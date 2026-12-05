# Everything round (2026-12-04)

Owner's request: add lesion cases, personal notes, a printable model download, brainstem cross-sections, more cognition topics, carry the familiarity level to the Artificial page, and a vessel layer. Check on the Android emulator and the iOS simulator. Deploy only on the owner's go-ahead.

Read `CLAUDE.md` in the repo root first. Its rules bind every agent: no build step, no external requests from the site (plain links out are fine), cited facts only, `textContent` never `innerHTML` with data, never call the app AI-powered, saved keys start with `neuroapp.`, do not read or touch `github-recovery-codes.txt`. No OpenStax or Britannica as sources. Plain language, sentences under 25 words, no em dashes. Wrap every storage read and write in try/catch. Touch targets at least 44 px on phones; no sideways scroll at 375 px. Use `/opt/anaconda3/bin/python3` for Python and `/usr/bin/grep` for grep.

**No agent commits, pushes, starts a server, uses a browser pane, or edits `sw.js`.** Edit only the files you own (table below). If you need a change in a file you do not own, say so in your report. Put your real report first in your final message: what you built, what you verified and how, what is not done, and any fault you noticed elsewhere.

## Pieces and owners

| # | Piece | Files it may edit |
|---|---|---|
| A | Familiarity carry | `viewer/public/index.html`, `viewer/public/artificial.html` |
| B | Atlas: hook, lesion section, mounts | `viewer/public/atlas-viewer.html` |
| C | Notes | `viewer/public/notes.js` (new), `viewer/public/privacy.html` |
| D | Printable download | `scripts/export_print.py` (new), `viewer/public/print/` (new), `viewer/public/print.html` (new), `NOTICE.md` |
| E | Brainstem sections | `viewer/public/brainstem.html` (new), `viewer/public/content/brainstem.json` (new) |
| F | Cognition topics part 3 | `docs/tasks/cog-part3.json` (new) |
| G | Cognition topics part 4 | `docs/tasks/cog-part4.json` (new) |
| H | Lesion cases | `docs/tasks/lesions-draft.json` (new) |
| Lead | merge, `sw.js`, nav links, sitemap, checks | everything else |

## Contracts

### A. Familiarity carry
The home page asks "How familiar are you with neuroscience?" (New to it / Some background / Expert). `artificial.html` reads its level from `neuroapp.profile.v1`. Today the home choice does not reach the Artificial page. Make the home choice saved in the form the other pages already read (look at how `atlas-viewer.html`, `neuron.html`, `imaging.html` and `artificial.html` read and write `neuroapp.profile.v1`; do not change the stored format), so the Artificial page opens at the chosen level. Do not rename keys. Keep everything working when nothing is saved.

### B. Atlas hook, lesion section, mounts (`atlas-viewer.html`)
1. **Event.** Whenever the selected structure or shown lesson changes (select, deselect, group opened, deep link on load), dispatch
   `window.dispatchEvent(new CustomEvent('gyrafold:structure', {detail: {id, title, topicId}}))`
   where `id` is the atlas structure's stable id or name used in the URL hash (null when nothing is selected), `title` its display name, `topicId` the `learning.json` topic id shown (or null). Also expose `window.GyrafoldAtlas = { current() }` returning the same object.
2. **Notes mount.** Add an empty `<div id="notes-mount"></div>` inside the Explore lesson panel, below the lesson content, visible whenever a structure is selected. Load `./notes.js` with a plain `<script src>` near the other tail scripts (after `path.js`). Do not write notes code.
3. **Lesion section.** Load `./content/lesions.json` (schema below) the way `cognition.json` is loaded (see `validateCognition`, `buildCognitionSection`, `mountCognition`, `placeCognition`). Validate strictly; on any failure show nothing. Render a section "When this area is damaged" for the shown topic: a `<details>`, collapsed by default on both paths, placed directly after the cognition section's lower slot. Each case shows its title, where the damage was, the findings as bullets, and one line on what it taught. Citations use the existing `.cite-sup` chip pattern (`sup.title` = citation, plus `tabIndex = 0` and `role="button"`, as the cognition section does) so the page's shared tap handler works. Until the lead adds `lesions.json` the fetch will 404: that must be silent.
4. Add two plain links in the Tools tab: "Print a 3D model" to `./print.html` and "Brainstem cross-sections" to `./brainstem.html`.

`lesions.json`:
```json
{
  "version": 1,
  "note": "Lesion cases for atlas regions. Keyed by topic id in learning.json.",
  "sources": { "<source_id>": { "citation": "APA style", "url": "https://...", "license": "CC BY 4.0 | open access | abstract only" } },
  "topics": [
    { "id": "hippocampus",
      "cases": [
        { "title": "Patient H.M.",
          "damage": { "text": "Where the damage was and how it happened.", "cite": ["source_id"] },
          "findings": [ { "text": "One thing that changed, or one thing that was spared.", "cite": ["source_id"] } ],
          "lesson": { "text": "What this taught about the region.", "cite": ["source_id"] } }
      ] }
  ]
}
```
1 to 3 cases per topic, 2 to 4 findings per case. Every `text` has at least one `cite`.

### C. Notes (`notes.js`)
A plain script, no modules. On load and on every `gyrafold:structure` event it fills `#notes-mount` (if present) for the current structure (`window.GyrafoldAtlas.current()`); it clears the mount when nothing is selected. UI: a collapsed `<details>` "My notes" with a labelled `<textarea>`, a saved-state line ("Saved on this device"), and, when any note exists, "Download all notes" (a `.txt` file built with a Blob, one heading per structure) and "Delete this note" (asks once, in the page, not with `confirm()`).
Saved key `neuroapp.notes.v1` = JSON `{"version":1,"notes":{"<structure id>":{"title":"...","text":"...","updated":"ISO date"}}}`. Save on input with a short debounce; drop the entry when the text is empty. Cap each note at 5000 characters. Notes never leave the device: no network calls. Carry its own small `<style>` injected once, using the page's CSS variables with fallbacks (see how `path.js` does it). Add one plain sentence to `privacy.html` saying notes are stored only in this browser and are removed by clearing site data or deleting them.
Test the logic with node against a small fake DOM if you can, and say what you could not run.

### D. Printable download
`scripts/export_print.py` (uses `trimesh` and `numpy`, both installed in `/opt/anaconda3`) reads `viewer/public/models/*.glb` and `viewer/public/atlas-manifest.json` and writes into `viewer/public/print/` a small set of binary STL files in millimetres, zipped. Proposed sets: (1) whole brain as two hemispheres plus cerebellum and brainstem, (2) the lobes of one hemisphere as separate parts, (3) deep structures (thalamus, basal nuclei, hippocampus, amygdala, ventricles) as separate parts. Use the manifest's group hierarchy to pick members. Keep the whole `print/` folder under 40 MB; simplify meshes if needed and say how. Report honestly whether each part is watertight (`trimesh` can tell); do not claim print-readiness you did not measure.
Licence: the atlas licence (`third_party/spl-brain-atlas/SLICER-LICENSE.txt`, Part B) requires its terms to travel with every copy, prefaced by the sentence quoted in `NOTICE.md`, and modified versions to be marked as modified. Put that licence text, the citation and a short "what was changed" README inside every zip, and say on the page that these are modified versions, for research and education, not for clinical use.
`print.html`: a simple page in the site's style (copy the header, nav and CSS variables from `scans.html`; Home link required; load `./path.js` and `./feedback.js` like `scans.html` does) listing each zip with its parts, size, units and the watertight result, plus the licence note. Add a "Printable models" paragraph to `NOTICE.md`.

### E. Brainstem cross-sections
`brainstem.html` + `content/brainstem.json`. Four schematic cross-sections drawn as inline SVG built from data: rostral midbrain (superior colliculus level), mid pons, rostral medulla (olive level), caudal medulla. Each shows the main labelled parts (tracts and nuclei). Tapping a part, or picking it from a list beside the drawing, shows a short cited note: what it is and what damage there causes. Mark every drawing "Schematic, not to scale". Positions must follow the cited source's description (dorsal/ventral, medial/lateral); list in your report any placement you were unsure of. Every statement cited; sources must be open (for example NCBI Bookshelf / StatPearls chapters, open-access reviews); record url and licence per source in the JSON. Keyboard and screen-reader usable: every part is also in the list, which is real buttons. Copy the header, nav and CSS variables from `scans.html`; Home link required; load `./path.js` and `./feedback.js`. Works at 375 px.

### F, G. Cognition topics (parts 3 and 4)
Same schema and rules as `viewer/public/content/cognition.json` (read it, and `docs/tasks/paths-round.md` "Shared contract"): per topic a `summary`, 3 to 5 `points`, 1 to 3 `methods`, 0 to 3 `models` (ids and titles only from `docs/tasks/compneuro-models.json`; leave empty before forcing a weak link). Write a file with the same top-level shape (`version`, `note`, `sources`, `topics`). Open each source and read at least its abstract before citing it; record `license` as "abstract only" when that is all you read. Claims must be what the source says, hedged as the source hedges.
- Part 3 (F): corpus-callosum, hypothalamus, midbrain, pons, medulla, caudate-nucleus, putamen, globus-pallidus-interna, subthalamic-nucleus, pulvinar, lateral-geniculate, medial-geniculate, dorsomedial-thalamic-nucleus, anterior-thalamic-nucleus, fornix, mammillary-body, dentate-nucleus, cerebellum-crus-i-ii
- Part 4 (G): superior-frontal-gyrus, frontal-pole, lateral-orbital-gyrus, middle-temporal-gyrus, inferior-temporal-gyrus, temporal-pole, transverse-temporal-gyrus, superior-temporal-sulcus, insula-limen, claustrum, cuneus, lingual-gyrus, lateral-occipital-gyri, paracentral-lobule, intraparietal-postcentral-sulci, inferior-colliculus, cerebral-white-matter, cerebellar-vermis

### H. Lesion cases
`docs/tasks/lesions-draft.json` in the `lesions.json` schema above. Real, published cases and classic lesion syndromes only; never an invented patient. Topics (learning.json ids): hippocampus, amygdala, frontal-lobe, inferior-frontal-gyrus, superior-temporal-gyrus, precentral-gyrus, postcentral-gyrus, inferior-parietal-lobule, parietal-lobe, occipital-lobe, calcarine-sulcus, fusiform-gyrus, cingulate-gyrus, corpus-callosum, thalamus, subthalamic-nucleus, substantia-nigra, cerebellum, medulla, pons, midbrain, mammillary-body. Open each source and read at least the abstract; record what you read in `license`.

## Vessel layer
Not started. It needs Blender 4.2 to export arteries from the Z-Anatomy file (`scripts/export_zanatomy.py`), and Blender is not installed. It belongs on the Nervous system page (same Z-Anatomy body, so the vessels line up); it cannot go on the atlas brain, which is a different person.

## Status (lead notes, 2026-12-04 late; nothing committed or deployed)

- Done and merged locally: A (index.html saves level on pill click), B (atlas-viewer.html: `gyrafold:structure` event, `window.GyrafoldAtlas.current()`, `#notes-mount`, lesion section `.les-section`, Tools links), C (notes.js, privacy.html), D (scripts/export_print.py, print/ with 4 zips 34 MB, print.html, NOTICE.md; the solid zip is 7 closed solids on a 0.8 mm grid), `content/lesions.json` (22 topics, 26 cases, 30 sources, fact-checked: lesions-factcheck.md), `content/cognition.json` now 60 topics, 159 sources (parts 3 and 4 fact-checked: cog-part3/4-factcheck.md; backup of the 24-topic file in the scratchpad). All new content rests on abstracts unless the fact-check says full text.
- Preview-checked (desktop width, origin ev1.localhost:8791): hippocampus shows lesion section (collapsed) and notes; a note saves to `neuroapp.notes.v1`; caudate shows a new cognition topic; groups frontal and parietal lobe show cognition and lesion sections (event id `group:<id>`); print.html lists 4 zips; no console errors. Hash-only navigation does not reselect: use a new query string for a full reload.
- Still to do: E (brainstem.html + content/brainstem.json, agent running); check familiarity carry in the preview (pick Expert on home, open artificial.html); 375 px checks of atlas notes/lesions, print.html, brainstem.html; home link or card to print.html and brainstem.html; sitemap; `sw.js` bump to 2026-12-04.10 with `./notes.js`, `./content/lesions.json`, `./print.html`, `./print/print-manifest.json`, `./brainstem.html`, `./content/brainstem.json` in SHELL (not the zips); Codex and Antigravity review; Android emulator and iOS simulator checks (iOS tool said "No booted simulator found" last time); vault note, skill update, Drive doc; deploy only on the owner's go-ahead.
- Vessel layer waits on the owner's answer about installing Blender.
- Lead hand-over: Fable weekly usage 91% at last read; switch lead to Opus 5.5 at about 98% (`set_session_model`).
- Update: E landed (brainstem.html, content/brainstem.json: 4 levels, 27 parts, 8 PMC sources; several placements flagged schematic in the agent's report). Lead fixed two faults in brainstem.html (cite buttons printed as "[object HTMLButtonElement]" in the level intro; level tabs 40 px, now 44). Done by lead: `sw.js` at 2026-12-04.10 with the new files in SHELL, sitemap, two home cards. Preview-checked at desktop and 375 px (origins ev1/ev2.localhost:8791): familiarity carry works (Expert on home opens Artificial at Expert), brainstem page, print page, home cards, atlas notes and lesion section; no sideways scroll, no console errors. Still to do: independent check of brainstem facts and placements, Codex and Antigravity review, Android and iOS checks, vault, skill, Drive, deploy on go-ahead.

## Status, 2026-12-04 late (lead)

Built locally, NOT committed or deployed; `sw.js` at `2026-12-04.10`. Brainstem fact-check applied (`brainstem-factcheck.md`). Codex: 12 findings, 11 fixed (open: `export_print.py` staging). Checked in preview, Android emulator Chrome, iOS simulator Safari; after the Codex fixes only the preview was re-run. Open: vessel layer (needs Blender, owner's call), slicer test of the STL files, offline, screen readers.
