"""build-topics.py — 从 full-knowledge 原子库生成主题索引 topics.json v1
种子：高频 tags（频次≥15）+ 原子标题别名；按边度数选代表原子。
完整重建，包括早期知识。
"""
import json, io, os, sys, collections

FK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "references", "full-knowledge") if "__file__" in globals() else ".claude/skills/自观/references/full-knowledge"
FK = os.environ.get("FK", FK)

FREQ_MIN = 15

def load_atoms(only_src=None):
    atoms = []
    for f in sorted(os.listdir(os.path.join(FK, "records"))):
        if not f.endswith(".jsonl"): continue
        if only_src and f != only_src: continue
        for l in io.open(os.path.join(FK, "records", f), encoding="utf-8"):
            l = l.strip()
            if l: atoms.append(json.loads(l))
    if not only_src:
        atoms.extend(json.loads(l) for l in io.open(os.path.join(FK,"legacy-records.jsonl"),encoding="utf-8") if l.strip())
    return [a for a in atoms if a.get("retrieval_scope")!="context"]

def load_edges():
    edges = []
    p = os.path.join(FK, "relations.jsonl")
    if os.path.isfile(p):
        for l in io.open(p, encoding="utf-8"):
            l = l.strip()
            if l: edges.append(json.loads(l))
    edges.extend(json.loads(l) for l in io.open(os.path.join(FK,"legacy-bridges.jsonl"),encoding="utf-8") if l.strip())
    return edges

def build():
    atoms = load_atoms()
    edges = load_edges()
    tag_freq = collections.Counter()
    for a in atoms:
        for t in a.get("tags", []): tag_freq[t] += 1
    hot_tags = {t for t, c in tag_freq.items() if c >= FREQ_MIN}
    degree = collections.Counter()
    for e in edges:
        for end in ("source", "target"):
            if end in e: degree[e[end]] += 1
    topics = {}
    for a in atoms:
        hits = [t for t in a.get("tags", []) if t in hot_tags]

        for t in hits:
            topics.setdefault(t, []).append(a["id"])
    out = {"schema": "self-insight-topics-v1", "topics": {}}
    for name, ids in sorted(topics.items()):
        idset = set(ids)
        core = sorted(idset, key=lambda x: (degree.get(x, 0),x), reverse=True)[:15]
        conf = sum(1 for e in edges if e.get("kind") in ("conflict", "conditional_difference")
                   and e.get("source") in idset and e.get("target") in idset)
        mods = collections.Counter()
        for a in atoms:
            if a["id"] in idset:
                for m in a.get("modules", []): mods[m] += 1
        out["topics"][name] = {
            "topic_id": name,
            "name": name,
            "aliases": [name],
            "modules": [m for m, _ in mods.most_common()],
            "core_atom_ids": core,
            "atom_count": len(idset),
            "conflict_count": conf,
            "updated_at": "2026-12-14",
        }
    p = os.path.join(FK, "topics.json")
    json.dump(out, io.open(p, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=1)
    print("topics:", len(out["topics"]), "->", p)

if __name__ == "__main__":
    build()
