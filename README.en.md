# Self Insight · 自观

A conversational skill for understanding personal difficulties and clarifying relationships and responsibilities. It chooses one primary module and consults supporting modules when needed.

[中文](README.md)

**9 modules · 13,525 knowledge atoms · Concepts, relations, cases & counterexamples**

![Self Insight: main entry, nine modules, seven-step self-awareness and knowledge atoms](assets/module-map.png?v=20261106-atoms)

| Module | Purpose |
|---|---|
| Self-awareness | Explore recurring feelings, self-judgments and relationship patterns |
| Boundaries | Clarify responsibilities, communicate limits and respond to violations |
| Understanding Emotions | Understand emotional interactions between children and caregivers |
| Rules & Actions | Explore parenting expectations, behavior and relationships |
| Dependency & Loss of Control | Understand children's dependency problems and support options |
| Stages & Roles | Adapt expectations to developmental stages |
| Inner Capacities | Explore conditions for autonomy, self-control and empathy |
| Personal Practice | Support caregivers through self-care, learning and communication |
| Focus | Distinguish environmental distractions, development and children's attention difficulties |

Display names do not broaden the original scope. Parenting material is not automatically applied to adults. Self-awareness may consult other modules without presuming a family cause.

## Contents and use

One entry point and nine modules, backed by knowledge atoms and method packs covering concepts, relations, cases and counterexamples. The original 477 atoms, 54 knowledge and case files and dialogue methods remain intact. Full extraction adds 13,048 knowledge atoms, for 13,525 in total. Search covers both layers and follows conditional links between them.

Atoms retain procedures, cases, applicability conditions, limits and provenance; they are not raw text chunks or a glossary. The breakdown is 11,144 concepts, 166 relations, 1,961 cases and 209 counterexamples. Another 42 context items are retained separately and excluded from the atom count. Entries with different conditions remain distinct, so the total is not a count of unique concepts. Original transcripts, private notes, identity mappings and internal audit material are neither distributed nor required to use the skill.

Install all ten skills:

```sh
npx -y skills add Ptothez/self-insight-skill --skill '*'
```

The installer guides you through supported agents and installation scope. Keep all ten directories together with their original names. Installation requires Node.js / npx; use requires an agent that supports skills. Local knowledge search uses the Python 3 standard library, with no API, account or additional Python packages. Without Python, the agent can follow the included Markdown module indexes and read the knowledge files.

For example: "Use Self Insight to explore why I feel guilty after saying no." You may also specify a module. It follows facts and responses rather than a fixed number of questions. Cases are recorded only on explicit request.

It answers using the included knowledge and what you share. It asks for missing facts when they matter. Original documents are needed only when you request a check against a specific source. Missing information is not invented; unanswered questions remain explicit.

For example, a conversation may start with why a child's performance feels like a judgment of your worth, then move to practical responsibilities. The entry point keeps the known facts and consults Boundaries or another relevant module without restarting the story or assuming that every personal difficulty has a family cause.

### Personal "Self-Awareness Pattern Web" (Offline Interactive Map, Growing Across Sessions)

At the natural end of a first calm session, Self Insight can optionally explain and generate a local, offline single-file interactive HTML map ("Self-Awareness Pattern Web" — zero external network requests, not a diagnosis). Session 1 starts honestly from real scatter notes, open questions and verified counterexamples without fabricating full six-layer lines; later sessions incrementally grow the same user's map with automatic JSON backups via the bundled Python 3 standard-library CLI (`scripts/pattern_web.py`), offering 3D globe, six-layer matrix and growth-archive views. Never pitched during acute safety risks, overload or meta-protests.

## Limits

This supports reflection and conversation, not professional diagnosis or treatment. Acute safety risks take priority. Examples are not evidence that a user must have had a particular experience.

Documentation is bilingual. Core methods and knowledge remain in Chinese, without abridged translations replacing them. Other-language conversation quality depends on the model and has not been separately tested.

## Review existing patterns

Search your saved records offline. Select a node to see recorded links, sources and exceptions. The page does not save queries or add events. Confirm updates separately with the agent. The --consult option retrieves contextual links and counterexamples.

[Maintenance](MAINTENANCE.md)
