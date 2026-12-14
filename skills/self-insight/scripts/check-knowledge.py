"""Offline integrity and retrieval regression checks. Run from any directory."""
from pathlib import Path
import json
import subprocess
import sys

scripts = Path(__file__).resolve().parent
base = scripts.parent / "references/full-knowledge"


def run(name, *args):
    return json.loads(subprocess.check_output([sys.executable, "-B", str(scripts/name), *args],
                                              env=dict(__import__("os").environ, PYTHONIOENCODING="utf-8")))


def rows(path):
    return [json.loads(x) for x in path.read_text(encoding="utf-8-sig").splitlines() if x.strip()]


def check(condition, label):
    if not condition:
        raise ValueError(label)


files = sorted((base/"records").glob("*.jsonl"))
records = rows(base/"legacy-records.jsonl") + [r for f in files for r in rows(f)]
ids = {r["id"] for r in records}
check(len(ids)==len(records), "duplicate IDs")
edges = rows(base/"relations.jsonl") + rows(base/"legacy-bridges.jsonl")
check(all(e["source"] in ids and e["target"] in ids for e in edges), "dangling edge")
new = [r["id"] for r in records if "relations" not in r]
if new:
    args = [v for key in new for v in ("--id",key)]
    result = run("search-knowledge.py", *args, "--related")
    found = {r["id"]:r for r in result["records"]}
    for k in new:
        check(found[k]["relations"] or found[k]["incoming"], k)
        for edge in found[k]["relations"]+found[k]["incoming"]:
            check(edge["source"] in found and edge["target"] in found, k)
report = {}
for f in files:
    if not any(r["id"] in new for r in rows(f)):
        continue
    scan = run("scan-conflicts.py", f.name)
    check(set(scan["coverage"])=={r["id"] for r in rows(f)}, f.name)
    check(all(scan["coverage"].values()),"unmatched candidates in "+f.name)
    report[f.name] = scan["stats"]["pairs"]
for query,expected in [
    ("孩子作业拖拉，老师留堂好几次也没用，要不要送晚托", ["s-jz20261210-c001:a010","s-jz20261210-c001:a009"]),
    ("搬开了还要立刻答应家里的要求", ["s-zx20261208-c001:a008"]),
    ("没有时间 取舍", ["s-lm20261204b-c001:a004"])]:
    result = run("search-knowledge.py","--consult",query)
    actual = {r["id"] for r in result["matches"]} | {e["record"]["id"] for e in result["connected"]}
    check(set(expected)<=actual,query)
print(json.dumps(dict(records=len(ids),checked_relations=len(edges),external_only=len(new),pairs=report)))
