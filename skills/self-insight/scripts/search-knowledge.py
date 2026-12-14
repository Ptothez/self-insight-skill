"""Search the bundled knowledge locally; no API, account, original course or absolute path required."""
from __future__ import annotations

import argparse
import math
from collections import Counter
import json
from pathlib import Path
import re
import sys

sys.stdout.reconfigure(encoding='utf-8')


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def features(value):
    text = value.lower()
    result = re.findall(r'[a-z0-9]{2,}', text)
    for run in re.findall(r'[\u3400-\u9fff]+', text):
        result.extend(run[i:i+2] for i in range(len(run)-1))
    return Counter(result)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('query', nargs='?', default='')
    parser.add_argument('--module')
    parser.add_argument('--id', action='append', default=[])
    parser.add_argument('--source')
    parser.add_argument('--related', action='store_true')
    parser.add_argument('--limit', type=int, default=12)
    parser.add_argument('--offset', type=int, default=0)
    parser.add_argument('--library', type=Path)
    parser.add_argument('--list-sources', action='store_true')
    parser.add_argument('--origin', choices=['all', 'legacy', 'expanded'], default='all')
    parser.add_argument('--include-context', action='store_true')
    parser.add_argument('--consult', action='store_true', help='Find context and counterexamples across modules')
    args = parser.parse_args()
    base = args.library or Path(__file__).resolve().parent.parent / 'references/full-knowledge'
    catalog = read_json(base / 'catalog.json')
    if args.list_sources:
        print(json.dumps(catalog['sources'], ensure_ascii=False, indent=2))
        return
    records = []
    files = [base / 'records' / (s['id'] + '.jsonl') for s in catalog['sources'] if s.get('records')]
    for path in files:
        for line in path.read_text(encoding='utf-8-sig').splitlines():
            if line.strip():
                row = json.loads(line)
                row.setdefault('source_refs', [{'source_id': path.stem, 'blocks': []}])
                records.append(row)
    legacy = base / 'legacy-records.jsonl'
    if legacy.is_file():
        records.extend(json.loads(line) for line in legacy.read_text(encoding='utf-8-sig').splitlines() if line.strip())
    all_by_id = {r['id']: r for r in records}
    # Store every edge once per direction of lookup, retaining its actual source.
    edges = {}
    for name in ('relations.jsonl', 'legacy-bridges.jsonl', 'knowledge-differences.json'):
        path = base / name
        if not path.exists():
            continue
        rows = read_json(path) if name.endswith('.json') else (
            json.loads(x) for x in path.read_text(encoding='utf-8-sig').splitlines() if x.strip())
        for edge in rows:
            key = (edge['source'], edge['target'], edge['kind'], edge.get('condition',''))
            edges[key] = edge
    guide_path = base/'application-notes.json'
    guidance = read_json(guide_path) if guide_path.exists() else {}
    for r in records:
        for edge in r.get('relations', []):
            key = (r['id'], edge['target'], edge['kind'], edge.get('condition',''))
            edges.setdefault(key, dict(edge, source=r['id']))
        r['relations'] = []
        r['incoming'] = []
        if r['id'] in guidance:
            r['use_boundary'] = guidance[r['id']]
        if r.get('evidence') == 'reported_case':
            r['use_boundary'] = r.get('use_boundary','') + '同一框架内的个案线索。区分当事人陈述与咨询者解释，先核对是否适用。'
    for e in edges.values():
        if e['source'] in all_by_id:
            all_by_id[e['source']]['relations'].append(e)
        if e['target'] in all_by_id:
            all_by_id[e['target']]['incoming'].append(e)
    if args.origin == 'legacy':
        records = [r for r in records if r['id'].startswith('legacy:')]
    elif args.origin == 'expanded':
        records = [r for r in records if not r['id'].startswith('legacy:')]
    if args.source:
        records = [r for r in records if any(x['source_id']==args.source for x in r['source_refs'])]
    if not args.include_context and not args.id:
        records = [r for r in records if r.get('retrieval_scope', 'knowledge') == 'knowledge']
    if args.module and not args.consult:
        records = [r for r in records if args.module in r['modules']]
    by_id = {r['id']: r for r in records}
    if args.id:
        missing = [x for x in args.id if x not in by_id]
        if missing:
            raise SystemExit('Unknown id in selected scope: ' + ', '.join(missing))
        selected = [by_id[x] for x in args.id]
        if args.related:
            extra = {edge['target'] for r in selected for edge in r['relations']}
            extra.update(e['source'] for r in selected for e in r['incoming'])
            selected += [all_by_id[x] for x in sorted(extra-set(args.id)) if x in all_by_id]
        total = len(selected)
    else:
        if not args.query and not args.source:
            parser.error('Provide a query, --source or --id')
        query = features(args.query)
        # Expand everyday wording into retrieval alternatives, never conclusions.
        variants_found = []
        if args.consult:
            for variants in (('搬开','搬走','搬出去','分开住','分居','形式离开'),
                             ('催促','催他','一直催','磨蹭','拖拉'), ('课后托管','托管班','晚托'),
                             ('停不下来','不敢休息','不能休息','闲不住','做完之前','家务'), ('说不出口','不敢说','不敢表达')):
                if any(term in args.query for term in variants[:4]):
                    variants_found.extend(variants)
                    query.update(features(' '.join(variants)))
        scored = []
        if len(query)>3:
            for k in ('要不','不要','要送','还是','怎么','自己','觉得','感觉','可以','没有','孩子','老师','好几','几次','一样'):
                query.pop(k,None)
        hits = []
        frequency = Counter()
        for r in records:
            title = features(r['title'] + ' ' + ' '.join(r['tags']) + ' ' + ' '.join(r.get('alternate_titles', [])))
            body = features(r['content'] + ' ' + ' '.join(r['steps'] + r['conditions'] + r['limits']))
            match = {k: (2.6 if k in title else 1) for k in query if k in title or k in body}
            if match or not args.query:
                frequency.update(match.keys())
                hits.append((r, match))
        for r, match in hits:
            score = sum(weight * math.log((len(records)+1)/(1+frequency[k]) + 1)**2 for k,weight in match.items())
            if match:
                # Contiguous phrases beat rare accidental bigrams between words.
                text = r['title'] + ' ' + r['content']
                terms = [k for k in match if k in args.query]
                if terms:
                    score += max((390 if args.query.endswith(k) or k in r['tags'] else 65) / frequency[k] for k in terms)
                phrase_hits = [v for v in set(variants_found) if v in text and len(v)>=3]
                score += min(4,len(phrase_hits))*120
                if any(v in r['title'] for v in phrase_hits):
                    score += 90
                if any(v in text and v in args.query for v in variants_found):
                    score += 300
            if args.query and args.query in r['title']:
                score += 150
            if args.consult and args.module in r['modules']:
                score *= 1.15
            scored.append((score, r))
        scored.sort(key=lambda x: (-x[0], x[1]['id']))
        total = len(scored)
        selected = [r for _, r in scored[args.offset:args.offset + max(1, args.limit)]]
    if args.consult:
        def card(r):
            fields = ('id','title','content','conditions','limits','modules','evidence','use_boundary','risk_flags','review_notes','source_refs')
            return {k:r[k] for k in fields if r.get(k)}
        roots = selected[:3]
        nearby = {}
        for rank,r in enumerate(roots):
            for e in r['relations'] + r['incoming']:
                other = e['source'] if e['target']==r['id'] else e['target']
                if other not in all_by_id or all_by_id[other].get('retrieval_scope')=='context':
                    continue
                priority = e['kind'] in ('conflict','contrasts','conditional_difference','uncertain')
                order = (not priority, sum(v[2]==rank for v in nearby.values()), rank)
                if other not in nearby or order < nearby[other][0]:
                    nearby[other] = (order,e,rank)
        ordered = sorted(nearby, key=lambda x:nearby[x][0])
        counter = [card(r) for _,r in scored if r['type']=='anti-pattern'][:2] if not args.id else []
        active = {r['id'] for r in roots} | set(ordered[:6])
        links = [l for l in read_json(base/'module-links.json') if active.intersection(l.get('atom_ids',[]))] if (base/'module-links.json').exists() else []
        print(json.dumps(dict(module_links=links,matches=[card(r) for r in roots],
            connected=[dict(edge=nearby[x][1], record=card(all_by_id[x])) for x in ordered[:6]],
            more=ordered[6:], counter_candidates=counter,
            check='只按相关性召回。核对对象、成立条件和反例，不适用即弃用。无证据时不归因。'), ensure_ascii=False))
        return
    print(json.dumps({'total_matches': total, 'returned': len(selected), 'records': selected,
                      'note': 'Course and case material. Check provenance and applicability.'}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
