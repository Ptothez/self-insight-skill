"""scan-conflicts.py — 冲突扫描轮的机械部分
用法：python scan-conflicts.py <新原子来源文件>（如 records/s-jz20261210.jsonl）
输出：
1. 邻居包（candidate card）：逐条标签和标题近邻 → 语气仅辅助排序 → 对子清单（供四家共同判定）
2. 机械检查：矛盾词对子、同条件反向、近似重复标题、孤立边、superseded 仍被引用、边界缺省
只读，不改任何文件。
"""
import json, io, os, sys, re, collections

FK = os.environ.get("FK", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "references", "full-knowledge"))
MODAL_POS = ["必须", "应该", "要", "可以", "能够"]
MODAL_NEG = ["不要", "不能", "不许", "绝不", "禁止", "不应", "不用", "无法", "不敢"]


def load_jsonl(p):
    return [json.loads(l) for l in io.open(p, encoding="utf-8") if l.strip()]

def load_all_atoms():
    atoms = []
    rec_dir = os.path.join(FK, "records")
    for f in sorted(os.listdir(rec_dir)):
        if f.endswith(".jsonl"):
            atoms += load_jsonl(os.path.join(rec_dir, f))
    return atoms + load_jsonl(os.path.join(FK, "legacy-records.jsonl"))

def modal_words(text):
    affirmative = re.sub("不应该|不需要|" + "|".join(MODAL_NEG), "", text)
    has_pos = [w for w in MODAL_POS if w in affirmative]
    has_neg = [w for w in MODAL_NEG if w in text]
    return has_pos, has_neg

def main(src_file):
    path = src_file if os.path.isfile(src_file) else os.path.join(FK, "records", os.path.basename(src_file))
    new_atoms = load_jsonl(path)
    all_atoms = load_all_atoms()
    edges = load_jsonl(os.path.join(FK, "relations.jsonl"))
    edges += load_jsonl(os.path.join(FK, "legacy-bridges.jsonl"))

    # Compare against old and same-batch peers. No batch-wide quota.
    new_ids = {a["id"] for a in new_atoms}
    existing = {a["id"]:a for a in all_atoms if a["id"] not in new_ids and a.get("retrieval_scope")!="context"}
    existing.update({a["id"]:a for a in new_atoms})
    def grams(t):
        return set(t[i:i+2] for i in range(len(t)-1))
    terms = {k:grams(a["title"]) for k,a in existing.items()}
    checks, pairs, coverage, cand = [], [], {}, set()
    for na in new_atoms:
        key = na["id"]
        tags = set(na.get("tags",[]))
        pos, neg = modal_words(na["content"])
        ranked = []
        for cid,ca in existing.items():
            if cid == key:
                continue
            common = tags.intersection(ca.get("tags",[]))
            overlap = terms[key] & terms[cid]
            if not common and not overlap:
                continue
            sim = len(overlap)/max(1,len(terms[key]|terms[cid]))
            cp,cn = modal_words(ca["content"])
            opposite = bool((pos and cn) or (neg and cp))
            if sim >= .6 or na["title"]==ca["title"]:
                checks.append(("近似重复标题", key, cid))
            ranked.append((sim*8+len(common)+.35*opposite, cid, opposite, common))
        chosen = sorted(ranked,reverse=True)
        # Keep all sharing tags or substantial overlap, plus nearest title matches.
        for ix,(score,cid,opp,common) in enumerate(chosen):
            if ix>=8 and not common and score<2:
                continue
            cand.add(cid)
            ca=existing[cid]
            pairs.append((key,na["title"],cid,ca["title"],"情态词相反" if opp else "同主题或近邻"))
            if common and not ca.get("limits"):
                checks.append(("边界缺省候选",cid,key))
        coverage[key] = sum(x[0]==key for x in pairs)
        if not coverage[key]:
            checks.append(("无近邻，须人工补查",key,""))
    narrowed = [existing[k] for k in sorted(cand)]
    # 孤立边（新原子无 source 边）
    srcs = {e.get("source") for e in edges}
    for na in new_atoms:
        if na["id"] not in srcs:
            checks.append(("孤立边", na["id"], ""))
    # superseded 仍被引用
    sup = {e.get("target") for e in edges if e.get("kind") == "superseded"}
    refs = {e.get("source") for e in edges}
    for s in sorted(sup & refs):
        checks.append(("superseded 仍被引用", s, ""))
    def card(a):
        return {k:a.get(k) for k in ("id","title","content","tags","type","conditions","limits","evidence","source_refs")}
    out = {
        "coverage":coverage,
        "new_atoms":[card(a) for a in new_atoms],
        "candidate_card":[card(a) for a in narrowed],
        "pairs": pairs,
        "mechanical_checks": checks,
        "stats": {"topic_recall": len(cand), "narrowed": len(narrowed), "pairs": len(pairs), "checks": len(checks)},
    }
    print(json.dumps(out, ensure_ascii=False, indent=1))

if __name__ == "__main__":
    main(sys.argv[1])
