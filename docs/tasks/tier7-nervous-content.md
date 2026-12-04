# Task: Nervous system lessons (viewer/public/content/nervous.json)

Read `CLAUDE.md` first. Write ONE new file: `viewer/public/content/nervous.json`. Edit nothing else.
Do not commit.

## Read first
- `viewer/public/content/nervous-manifest.json`: the structures and groups the page shows. Your
  topics attach to these ids (`applies_to.structures` = structure ids, `applies_to.groups` = group ids).
- `viewer/public/content/learning.json`: house style for topics (short sentences, plain words,
  beginner and expert levels, every statement cited). Copy the tone, not the text.

## Schema (exact)
```
{"version": 1, "note": "...", "sources": {"<id>": {"citation": "APA 7", "url": "https://...", "license": "..."}},
 "overview": {"cns": {"summary": "...", "points": [{"text": "...", "cite": ["id"]}]}, "pns": {same}},
 "topics": [{"id": "kebab-id", "title": "...", "division": "cns" | "pns",
   "applies_to": {"structures": ["structure-id", ...], "groups": ["group-id", ...]},
   "short": "one line under 90 characters",
   "levels": {"beginner": {"summary": "...", "points": [2 to 4 of {"text","cite"}]},
              "expert":   {"summary": "...", "points": [3 to 5 of {"text","cite"}]}},
   "clinical": [0 to 2 of {"text","cite"}],
   "checks": [1 or 2 of {"q","options":[3 strings],"answer": index,"explain","cite"}]}],
 "glossary": [{"term","definition","cite"}]}
```
No empty strings anywhere. Every id in a `cite` must exist in `sources`; every source must be cited.

## Topics to write (about 40)
CNS: one topic per top group (brain, spinal-cord, spinal-tracts, spinal-grey, meninges) and one each
for: cerebrum, cerebellum, midbrain, pons, medulla oblongata, the corticospinal tracts (lateral +
anterior), the dorsal columns (gracile + cuneate fasciculi), the spinothalamic tracts, the
spinocerebellar tracts, the anterior horn, the posterior horn, the intermediolateral nucleus, the
spinal dura, the central canal.
PNS: one topic per group (spinal-roots, cranial-nerves, cervical-nerves if present, brachial-plexus,
thoracic-nerves, lumbar-plexus, sacral-plexus, sympathetic-trunk) and one each for: the twelve
cranial nerves (I to XII, one topic each, short), the cauda equina, spinal ganglia, median, ulnar,
radial, axillary, musculocutaneous, long thoracic, intercostal, femoral, obturator, sciatic, tibial,
common fibular, pudendal nerves.
Glossary: 15 to 25 terms a beginner meets on this page (e.g. nerve, tract, ganglion, plexus, ramus,
dermatome, afferent, efferent, somatic, autonomic, grey matter, white matter).

## Sourcing rules (strict)
- Your ONLY sources are the StatPearls chapters saved as text in `z-anatomy-src/sources/NBK*.txt`
  (`z-anatomy-src/sources/index.json` lists them). Each file starts with TITLE, AUTHORS, IN, UPDATED,
  ID, URL, LICENSE. Do not use the web, and do not use what you remember: if a statement is not in
  one of these files, do not write it.
- Read the whole chapter before writing a topic from it. Write only what the text supports.
- Write a topic ONLY when a saved chapter covers it. Topics in the list above with no chapter are
  left out (the page shows "No lesson yet"); name them in your report. More chapters may be added later.
- Source ids: `sp_<nbk id lowercase>`, e.g. `sp_nbk559056`. Citation in APA 7 from the header:
  Authors (year of UPDATED). Title. In *StatPearls*. StatPearls Publishing. `url` = the URL line.
  `license`: "CC BY-NC-ND 4.0".
- Summarise in your own words. Copy nothing beyond short technical terms.
- Numbers (counts, spinal levels, lengths) only when the chapter states them; say "about" when it does.
- Clinical notes are educational: what a lesion or compression commonly causes, as the chapter says.
  No advice, no treatment instructions.
- Never invent a fact to fill a slot. A shorter file is better than an unsupported sentence.
- For every point, keep a private check: which file and which sentence supports it. After writing,
  reread each point against its chapter and delete or fix any that goes beyond the text.

## Finish
Run `python3 scripts/tests/validate_content.py viewer/public/content/nervous.json` and fix every
error. Then report: number of topics and sources, topics you left out and why, and any statement
you are less than sure the source supports (quote the id and the sentence).
