#!/usr/bin/env python3
"""
自观（Self Insight）专属「自我认知模式大网」本地离线生成与增量更新工具。

子命令：
  init     初始化空白或指定称呼的用户模式大网目录并生成首版离线 HTML
  update   合并一轮咨询的结构化 JSON patch（自动备份旧 JSON、追加轮次日志、校验并重建 HTML）
  validate 校验目标目录的 data/patterns.json 结构、ID 唯一性与端点完整性
  build    用目标目录的 data/patterns.json 与自观内置模板重新打包单文件离线 HTML
"""
import argparse
import copy
import json
import shutil
import sys
from datetime import datetime
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parents[1]
ASSETS_DIR = SKILL_ROOT / "assets" / "pattern-web"
OUTPUT_HTML_NAME = "自我认知模式大网.html"
VALID_DOT_STATUS = {"attached", "belief_only", "unconnected", "question", "resource"}


def now_date() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def now_stamp() -> str:
    return datetime.now().strftime("%Y%m%d_%H%M%S_%f")


def default_data(owner: str = "") -> dict:
    today = now_date()
    return {
        "meta": {
            "title": f"{owner}的模式之网" if owner else "我的模式之网",
            "owner": owner,
            "generated": today,
            "updated": today,
            "round": 0,
            "corpus": "自观一对一咨询对话积累（本地离线，逐轮生长）",
            "boundary": "节点尽量保留本人原话；机制句是工作归纳而非临床诊断；单次经历不外推为全部关系或全部时候。",
            "sessions": [],
        },
        "beliefs": [],
        "ghosts": [],
        "lines": [],
        "links": [],
        "dots": [],
        "candidates": [],
        "clusters": [],
        "digList": [],
        "pairs": [],
    }


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def save_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def validate_data(data: dict) -> list[str]:
    errors = []
    if not isinstance(data, dict):
        return ["顶层必须是 JSON 对象"]

    for key in ["beliefs", "ghosts", "lines", "links", "dots", "candidates", "clusters", "digList", "pairs"]:
        if key not in data or not isinstance(data[key], list):
            errors.append(f"缺少列表字段: {key}")
    if errors:
        return errors

    seen_ids = {}

    def reg(item_id, kind):
        if not item_id or not isinstance(item_id, str):
            errors.append(f"{kind} 缺少字符串 id")
            return
        if item_id in seen_ids:
            errors.append(f"重复 id: {item_id} ({seen_ids[item_id]} 与 {kind})")
        else:
            seen_ids[item_id] = kind

    belief_ids = set()
    for b in data["beliefs"]:
        reg(b.get("id"), "belief")
        belief_ids.add(b.get("id"))
        if not b.get("name"):
            errors.append(f"belief {b.get('id')} 缺少 name")

    for g in data["ghosts"]:
        reg(g.get("id"), "ghost")

    line_ids = set()
    node_ids = set()
    for ln in data["lines"]:
        lid = ln.get("id")
        reg(lid, "line")
        line_ids.add(lid)
        stages = ln.get("stages") or []
        if len(stages) != 6:
            errors.append(f"line {lid} 的 stages 数量必须为 6，当前为 {len(stages)}（未走完六层请放入 candidates 或 dots）")
        for st in stages:
            sid = st.get("id")
            reg(sid, f"stage({lid})")
            node_ids.add(sid)
        if ln.get("belief") and ln["belief"] not in belief_ids:
            errors.append(f"line {lid} 指向不存在的 belief: {ln['belief']}")

    for lk in data["links"]:
        reg(lk.get("id"), "link")
        if lk.get("a") not in node_ids:
            errors.append(f"link {lk.get('id')} 端点 a 不存在: {lk.get('a')}")
        if lk.get("b") not in node_ids:
            errors.append(f"link {lk.get('id')} 端点 b 不存在: {lk.get('b')}")

    dot_ids = set()
    for d in data["dots"]:
        did = d.get("id")
        reg(did, "dot")
        dot_ids.add(did)
        if not d.get("title"):
            errors.append(f"dot {did} 缺少 title")
        st = d.get("status")
        if st not in VALID_DOT_STATUS:
            errors.append(f"dot {did} status 非法: {st}（允许值: {sorted(VALID_DOT_STATUS)}）")
        att = d.get("attach")
        if isinstance(att, dict) and att.get("line"):
            if att["line"] not in line_ids:
                errors.append(f"dot {did} attach.line 不存在: {att['line']}")
            stage_num = att.get("stage")
            if not isinstance(stage_num, int) or not (1 <= stage_num <= 6):
                errors.append(f"dot {did} attach.stage 须为 1..6 整数: {stage_num}")
        if d.get("belief") and d["belief"] not in belief_ids:
            errors.append(f"dot {did} belief 不存在: {d['belief']}")

    for c in data["candidates"]:
        reg(c.get("id"), "candidate")

    for k in data["clusters"]:
        reg(k.get("id"), "cluster")
        for mid in k.get("members") or []:
            if mid not in dot_ids:
                errors.append(f"cluster {k.get('id')} 引用不存在的 dot: {mid}")

    for t in data["digList"]:
        reg(t.get("id"), "digList")

    for idx, p in enumerate(data["pairs"]):
        if p.get("a") not in dot_ids or p.get("b") not in dot_ids:
            errors.append(f"pair #{idx + 1} 引用不存在的 dot: {p.get('a')} / {p.get('b')}")

    linked = set()
    for evt in data.get("events", []):
        reg(evt.get("id"), "event")
        if not evt.get("dots"):
            errors.append("事件必须指向散点")
        for ref in evt.get("dots",[]):
            if ref not in dot_ids or ref in linked:
                errors.append(f"事件散点缺失或重复归属 {ref}")
            linked.add(ref)
    return errors


def upsert_by_id(target_list: list, incoming: list) -> tuple[int, int]:
    idx_map = {item.get("id"): i for i, item in enumerate(target_list) if isinstance(item, dict) and item.get("id")}
    added = 0
    updated = 0
    for item in incoming or []:
        if not isinstance(item, dict) or not item.get("id"):
            continue
        item_id = item["id"]
        if item_id in idx_map:
            merged = copy.deepcopy(target_list[idx_map[item_id]])
            merged.update(item)
            target_list[idx_map[item_id]] = merged
            updated += 1
        else:
            target_list.append(copy.deepcopy(item))
            idx_map[item_id] = len(target_list) - 1
            added += 1
    return added, updated


def build_html(target_dir: Path) -> Path:
    data_path = target_dir / "data" / "patterns.json"
    if not data_path.is_file():
        raise FileNotFoundError(f"找不到数据文件: {data_path}")

    tpl = (ASSETS_DIR / "index.template.html").read_text(encoding="utf-8")
    css = (ASSETS_DIR / "style.css").read_text(encoding="utf-8")
    three_js = (ASSETS_DIR / "three.min.js").read_text(encoding="utf-8")
    app_js = (ASSETS_DIR / "app.js").read_text(encoding="utf-8")
    raw_json = data_path.read_text(encoding="utf-8").strip()

    # Prevent accidental </script> injection inside JSON strings
    safe_json = raw_json.replace("<", "\\u003c")
    data_js = f"window.__NET__ = {safe_json};"

    html = (
        tpl.replace("/*__STYLE__*/", css)
        .replace("/*__THREE__*/", three_js)
        .replace("/*__DATA__*/", data_js)
        .replace("/*__APP__*/", app_js)
    )
    out_path = target_dir / OUTPUT_HTML_NAME
    out_path.write_text(html, encoding="utf-8")
    return out_path


def cmd_init(args):
    target = Path(args.dir).resolve()
    data_path = target / "data" / "patterns.json"
    if data_path.is_file() and not args.force:
        data = load_json(data_path)
        out = build_html(target)
        print(json.dumps({
            "status": "exists",
            "message": "已存在既有模式大网数据，保留原数据并重新生成 HTML",
            "data": str(data_path),
            "html": str(out),
            "round": (data.get("meta") or {}).get("round", 0),
        }, ensure_ascii=False, indent=2))
        return 0

    data = default_data(owner=(args.owner or "").strip())
    save_json(data_path, data)
    out = build_html(target)
    print(json.dumps({
        "status": "initialized",
        "data": str(data_path),
        "html": str(out),
        "bytes": out.stat().st_size,
    }, ensure_ascii=False, indent=2))
    return 0


def cmd_update(args):
    target = Path(args.dir).resolve()
    data_path = target / "data" / "patterns.json"
    patch_path = Path(args.patch).resolve()
    if not patch_path.is_file():
        print(json.dumps({"status": "fail", "error": f"patch 文件不存在: {patch_path}"}, ensure_ascii=False))
        return 2

    patch = load_json(patch_path)
    if data_path.is_file():
        backup_dir = target / "data" / "backups"
        backup_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(data_path, backup_dir / f"patterns_{now_stamp()}.json")
        data = load_json(data_path)
    else:
        owner = (patch.get("meta") or {}).get("owner", "") or (args.owner or "")
        data = default_data(owner=owner)

    meta = data.setdefault("meta", {})
    if isinstance(patch.get("meta"), dict):
        for k, v in patch["meta"].items():
            if k != "sessions" and v is not None:
                meta[k] = v

    stats = {}
    for key in ["beliefs", "ghosts", "lines", "links", "dots", "candidates", "clusters", "digList", "events"]:
        if key in patch:
            a, u = upsert_by_id(data.setdefault(key, []), patch[key])
            stats[key] = {"added": a, "updated": u}

    if "pairs" in patch:
        existing_pairs = {(p.get("a"), p.get("b")) for p in data.setdefault("pairs", [])}
        p_added = 0
        for p in patch["pairs"] or []:
            key = (p.get("a"), p.get("b"))
            rev = (p.get("b"), p.get("a"))
            if key not in existing_pairs and rev not in existing_pairs:
                data["pairs"].append(copy.deepcopy(p))
                existing_pairs.add(key)
                p_added += 1
        stats["pairs"] = {"added": p_added, "updated": 0}

    sessions = meta.setdefault("sessions", [])
    sess = copy.deepcopy(patch.get("session") or {})
    next_round = int(sess.get("round") or (int(meta.get("round") or 0) + 1))
    sess.setdefault("round", next_round)
    sess.setdefault("date", now_date())
    sess.setdefault("summary", "增量更新模式大网")
    sess["changes"] = stats
    sessions.append(sess)

    meta["round"] = max(int(meta.get("round") or 0), next_round)
    meta["updated"] = now_date()
    if meta.get("owner") and meta.get("title") in ("", "我的模式之网"):
        meta["title"] = f"{meta['owner']}的模式之网"

    errors = validate_data(data)
    if errors:
        print(json.dumps({"status": "fail", "errors": errors}, ensure_ascii=False, indent=2))
        return 1

    save_json(data_path, data)
    out = build_html(target)
    print(json.dumps({
        "status": "updated",
        "round": meta["round"],
        "changes": stats,
        "counts": {
            "beliefs": len(data["beliefs"]),
            "lines": len(data["lines"]),
            "dots": len(data["dots"]),
            "resources": sum(1 for d in data["dots"] if d.get("status") == "resource"),
            "candidates": len(data["candidates"]),
            "clusters": len(data["clusters"]),
            "pairs": len(data["pairs"]),
        },
        "data": str(data_path),
        "html": str(out),
        "bytes": out.stat().st_size,
    }, ensure_ascii=False, indent=2))
    return 0


def cmd_validate(args):
    target = Path(args.dir).resolve()
    data_path = target / "data" / "patterns.json"
    if not data_path.is_file():
        print(json.dumps({"status": "fail", "errors": [f"找不到 {data_path}"]}, ensure_ascii=False))
        return 2
    data = load_json(data_path)
    errors = validate_data(data)
    print(json.dumps({
        "status": "pass" if not errors else "fail",
        "errors": errors,
        "counts": {
            "beliefs": len(data.get("beliefs") or []),
            "lines": len(data.get("lines") or []),
            "dots": len(data.get("dots") or []),
            "candidates": len(data.get("candidates") or []),
            "clusters": len(data.get("clusters") or []),
            "pairs": len(data.get("pairs") or []),
        },
    }, ensure_ascii=False, indent=2))
    return 0 if not errors else 1


def cmd_build(args):
    target = Path(args.dir).resolve()
    data_path = target / "data" / "patterns.json"
    data = load_json(data_path)
    errors = validate_data(data)
    if errors:
        print(json.dumps({"status": "fail", "errors": errors}, ensure_ascii=False, indent=2))
        return 1
    out = build_html(target)
    print(json.dumps({"status": "built", "html": str(out), "bytes": out.stat().st_size}, ensure_ascii=False, indent=2))
    return 0


def main():
    parser = argparse.ArgumentParser(description="自观专属自我认知模式大网生成与增量更新工具")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_init = sub.add_parser("init", help="初始化专属模式大网")
    p_init.add_argument("--dir", required=True, help="该使用者的独立模式大网目录")
    p_init.add_argument("--owner", default="", help="使用者称呼（可选）")
    p_init.add_argument("--force", action="store_true", help="强制覆盖已有 data/patterns.json")
    p_init.set_defaults(func=cmd_init)

    p_upd = sub.add_parser("update", help="合并单轮咨询 patch 并重建离线 HTML")
    p_upd.add_argument("--dir", required=True, help="该使用者的独立模式大网目录")
    p_upd.add_argument("--patch", required=True, help="本轮增量 JSON 文件路径")
    p_upd.add_argument("--owner", default="", help="若目录尚无数据时使用的称呼")
    p_upd.set_defaults(func=cmd_update)

    p_val = sub.add_parser("validate", help="校验 data/patterns.json")
    p_val.add_argument("--dir", required=True, help="该使用者的独立模式大网目录")
    p_val.set_defaults(func=cmd_validate)

    p_bld = sub.add_parser("build", help="重新组装离线单文件 HTML")
    p_bld.add_argument("--dir", required=True, help="该使用者的独立模式大网目录")
    p_bld.set_defaults(func=cmd_build)

    args = parser.parse_args()
    sys.exit(args.func(args))


if __name__ == "__main__":
    main()
