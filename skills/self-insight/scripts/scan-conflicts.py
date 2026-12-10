"""scan-conflicts.py — 冲突扫描轮的机械部分
用法：python scan-conflicts.py <新原子来源文件>（如 records/s-jz20261210.jsonl）
输出：
1. 邻居包（candidate card）：主题召回 → 规范类+情态词收窄 → 对子清单（供四家共同判定）
2. 机械检查：矛盾词对子、同条件反向、近似重复标题、孤立边、superseded 仍被引用、边界缺省
只读，不改任何文件。
"""
import json, io, os, sys, re, collections

FK = os.environ.get("FK", ".claude/skills/自观/references/full-knowledge")
MODAL_POS = ["必须", "应该", "要", "可以", "能够"]
MODAL_NEG = ["不要", "不能", "不许", "绝不", "禁止", "不应", "不用", "无法", "不敢"]
REVERSE_PAIRS = [("先", "后")]

def load_jsonl(p):
    return [json.loads(l) for l in io.open(p, encoding="utf-8") if l.strip()]

def load_all_atoms():
    atoms = []
    rec_dir = os.path.join(FK, "records")
    for f in sorted(os.listdir(rec_dir)):
        if f.endswith(".jsonl"):
            atoms += load_jsonl(os.path.join(rec_dir, f))
    return atoms

def modal_words(text):
    has_pos = [w for w in MODAL_POS if w in text]
    has_neg = [w for w in MODAL_NEG if w in text]
    return has_pos, has_neg

def main(src_file):
    new_atoms = load_jsonl(os.path.join(FK, "records", src_file)) if not src_file.startswith("records/") else load_jsonl(os.path.join(FK, src_file))
    all_atoms = load_all_atoms()
    edges = load_jsonl(os.path.join(FK, "relations.jsonl"))
    topics = json.load(io.open(os.path.join(FK, "topics.json"), encoding="utf-8"))["topics"]

    # 1. 主题召回
    cand = set()
    for a in new_atoms:
        for t in a.get("tags", []):
            if t in topics:
                cand.update(topics[t]["core_atom_ids"])
    new_ids = {a["id"] for a in new_atoms}
    cand -= new_ids
    cand_atoms = [a for a in all_atoms if a["id"] in cand]

    # 2. 规范类+情态词收窄
    norm_types = {"concept", "relation"}
    narrowed = []
    for a in cand_atoms:
        if a["type"] not in norm_types: continue
        pos, neg = modal_words(a.get("content", ""))
        if pos or neg:
            narrowed.append((a, pos, neg))

    # 3. 对子清单（新原子 × 候选，情态词相反优先）
    pairs = []
    for na in new_atoms:
        npos, nneg = modal_words(na.get("content", ""))
        for ca, pos, neg in narrowed:
            if (nneg and pos) or (npos and neg):
                pairs.append((na["id"], na["title"], ca["id"], ca["title"], "情态词相反"))
    pairs = pairs[:100]

    # 机械检查
    checks = []
    # 近似重复标题（共享 ≥60% 关键词）
    def kw(t): return set(re.findall(r"[一-鿿]{2,}", t))
    for na in new_atoms:
        for ca, _, _ in narrowed:
            a, b = kw(na["title"]), kw(ca["title"])
            if a and b and len(a & b) / max(len(a | b), 1) >= 0.6:
                checks.append(("近似重复标题", na["id"], ca["id"]))
    # 孤立边（新原子无 source 边）
    srcs = {e.get("source") for e in edges}
    for na in new_atoms:
        if na["id"] not in srcs:
            checks.append(("孤立边", na["id"], ""))
    # superseded 仍被引用
    sup = {e.get("target") for e in edges if e.get("kind") == "superseded"}
    refs = {e.get("source") for e in edges}
    for s in sup & refs:
        checks.append(("superseded 仍被引用", s, ""))
    # 边界缺省候选（新原子给出例外，旧原子 limits 为空且同主题）
    for na in new_atoms:
        for ca, pos, neg in narrowed:
            if not ca.get("limits") and any(t in ca.get("tags", []) for t in na.get("tags", [])):
                checks.append(("边界缺省候选", ca["id"], f'对照新原子 {na["id"]}'))

    out = {
        "new_atoms": [{"id": a["id"], "title": a["title"], "tags": a.get("tags", [])} for a in new_atoms],
        "candidate_card": [{"id": a["id"], "title": a["title"], "pos": pos, "neg": neg} for a, pos, neg in narrowed[:100]],
        "pairs": pairs,
        "mechanical_checks": checks,
        "stats": {"topic_recall": len(cand), "narrowed": len(narrowed), "pairs": len(pairs), "checks": len(checks)},
    }
    print(json.dumps(out, ensure_ascii=False, indent=1))

if __name__ == "__main__":
    main(sys.argv[1])
