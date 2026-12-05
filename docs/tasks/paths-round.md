# Two paths round (2026-12-04)

Owner's decision: one app, two paths through it, not two versions.
- `anatomy`: for neuroscience and medical learners. Leads with the atlas and the Nervous system page.
- `cognition`: for cognitive science and computational neuroscience learners. Leads with the Artificial side, Neuron and Imaging, and links brain regions to models in the owner's CompNeuro Study Tool.
Everything stays reachable from both paths. The choice is saved on the device and can be switched at any time.

Read `CLAUDE.md` in the repo root first. Its rules bind every agent: no build step, no external requests (plain links to other sites are fine), cited facts only, `textContent` never `innerHTML` with data, never call the app AI-powered, saved keys start with `neuroapp.`, do not read or touch `github-recovery-codes.txt`. No OpenStax or Britannica for new content. No agent commits, pushes, serves pages, or edits `sw.js`.

## Shared contract

**Saved key:** `neuroapp.path.v1`, value `"anatomy"` or `"cognition"`. Missing or any other value means no choice yet: behave exactly as the site does today. Wrap every storage read and write in try/catch.

**Change event:** after writing the key, dispatch `window.dispatchEvent(new CustomEvent('gyrafold:path', {detail: {path}}))`. Pages that care also listen for the `storage` event.

**Content file:** `viewer/public/content/cognition.json`

```json
{
  "version": 1,
  "note": "Cognition and computation notes for atlas regions. Keyed by topic id in learning.json.",
  "sources": { "<source_id>": { "citation": "APA style", "url": "https://...", "license": "CC BY 4.0 | open access | abstract only" } },
  "topics": [
    {
      "id": "hippocampus",
      "summary": "One or two plain sentences on what this region does in cognition.",
      "points":  [ { "text": "One claim.", "cite": ["source_id"] } ],
      "methods": [ { "text": "How this is measured or tested (task, imaging method, lesion evidence).", "cite": ["source_id"] } ],
      "models":  [ { "id": "<CompNeuro model id>", "why": "One sentence linking the model to this region.", "cite": ["source_id"] } ]
    }
  ]
}
```

Rules for the content: 3 to 5 `points`, 1 to 3 `methods`, 0 to 3 `models` per topic. Every `text` and `why` carries at least one `cite`. `models[].id` must be an id in `docs/tasks/compneuro-models.json`; leave `models` empty rather than force a weak link. Plain language, sentences under 25 words, no em dashes.

**CompNeuro link:** `https://compneuro-study-tool.onrender.com/model/<id>`, opened with `target="_blank" rel="noopener noreferrer"`. The link text is the model's `title` from `docs/tasks/compneuro-models.json` (copy the titles needed into the page's code or into cognition.json as `models[].title`; content agents add `title`).

## First-round regions (24 topic ids from learning.json)

Part 1: frontal-lobe, middle-frontal-gyrus, inferior-frontal-gyrus, cingulate-gyrus, precentral-gyrus, postcentral-gyrus, parietal-lobe, superior-parietal-lobule, inferior-parietal-lobule, precuneus, occipital-lobe, calcarine-sulcus

Part 2: temporal-lobe, superior-temporal-gyrus, fusiform-gyrus, hippocampus, parahippocampal-gyrus, amygdala, basal-nuclei, nucleus-accumbens, substantia-nigra, thalamus, cerebellum, superior-colliculus

## File ownership

| Piece | Owner | Files it may edit |
|---|---|---|
| Path picker and navigation | code agent A | `viewer/public/path.js` (new), `viewer/public/index.html`, and one `<script src="./path.js"></script>` line in `neuron.html`, `artificial.html`, `imaging.html`, `scans.html`, `nervous.html`, `privacy.html` |
| Atlas lesson panel | code agent B | `viewer/public/atlas-viewer.html` only |
| Content part 1 | content agent 1 | `docs/tasks/cog-part1.json` only |
| Content part 2 | content agent 2 | `docs/tasks/cog-part2.json` only |
| Merge, `sw.js`, checks, deploy | lead | everything else |

## Status, 2026-12-04 night (for whoever leads next)

Built locally, NOT committed or deployed. `sw.js` is at `2026-12-04.8` with `path.js` and `content/cognition.json` in `SHELL`.
- Content: 24 topics, 62 sources (61 read from the abstract only), 8 model links. Independent fact-check: 185 of 197 claims supported as written; the other 12 were reworded or cut.
- Reviews: Codex (8 findings, 6 fixed, 2 declined on purpose: the section stays available, collapsed, with no path chosen; model titles carry no dash). Antigravity (8 findings in `paths-review-agy.md`, all fixed except keyboard and touch access to citation chips, which the existing lesson chips also lack).
- Checked: preview (desktop), Android emulator Chrome at 412 px (home picker, choice carried to the atlas, atlas switch 44 px tall, hippocampus section open with its CompNeuro link, no sideways scroll).
- Not checked: iOS Safari (Xcode not installed), the home top bar between 761 and 1100 px after the wrap change, the five group-level topics (frontal-lobe, parietal-lobe, temporal-lobe, thalamus, cerebellum) when a group is opened, offline, screen readers.
- Open: the familiarity level picked on the home page is not carried to artificial.html; citation chips work by mouse hover only (all lessons).
- Deploy only on the owner's go-ahead. Do not commit `docs/tasks/tier4-*.md` (not ours) or `paths-android-atlas.png`.
