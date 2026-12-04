# Task: Nervous system page (viewer/public/nervous.html)

Read `CLAUDE.md` first. Build ONE new file: `viewer/public/nervous.html`. Do not edit any other file
(the lead edits index.html, sw.js, tests, NOTICE). Do not commit, serve, or open a browser.

## What it is
A page titled "Nervous system" with two tabs, **Central (CNS)** and **Peripheral (PNS)**, over one
shared 3D whole-body model of the nervous system. A learner picks a tab, sees that division's
structures in colour (the other division dimmed), taps a structure in 3D or in the list, and reads
its cited lesson.

## Data (already in the repo; read both before writing code)
- `viewer/public/content/nervous-manifest.json`: `pack.url` (one gzip GFPK v1 file), `bounds`,
  `groups[]` ({id,name,division,parent,color}), `structures[]` ({id,name,division,group,
  meshes:[{id,side: left|right|midline}]}), `context[]` (skeleton). Units metres, +Y up, +X = the
  subject's LEFT. 164 structures, 293 meshes, about 830k triangles.
- Pack decoding: copy the approach of `loadPack`/`parsePack()` in `viewer/public/atlas-viewer.html`
  (DecompressionStream gzip, then GFPK). Mesh ids in the pack are the `meshes[].id` strings plus
  `skeleton`. If DecompressionStream is missing or the fetch fails, show a plain message in the
  viewer area; the lists and lessons must still work.
- `viewer/public/content/nervous.json` (lessons; another agent is writing it now, so it may be
  missing or partial: the page must work without it and show "No lesson yet"):
  `{version, note, sources:{id:{citation,url,license}}, overview:{cns:{summary,points:[{text,cite:[ids]}]},
  pns:{...}}, topics:[{id,title,division,applies_to:{structures:[structure ids],groups:[group ids]},
  short, levels:{beginner:{summary,points:[{text,cite}]},expert:{...}}, clinical:[{text,cite}],
  checks:[{q,options:[..],answer:<index>,explain,cite}]}], glossary:[{term,definition,cite}]}`.
  Lesson for a structure: a topic listing its id; else a topic listing its group; else the nearest
  ancestor group's topic; else "No lesson yet". Show which structure or group the lesson is about
  when it is inherited from a group.

## Must have
1. Same shell as `viewer/public/scans.html` and `imaging.html`: identical CSP meta, fonts, CSS
   variables, top bar with the Gyrafold brand, a "Site home" link to `./index.html`, links to the
   other pages as those pages have them, manifest/theme-color/apple-touch-icon tags, and the same
   service worker registration line `navigator.serviceWorker.register("./sw.js")`.
   three.js from `./vendor/three/` through an import map, exactly as atlas-viewer.html does.
2. Tabs `Central (CNS)` and `Peripheral (PNS)` as a real tablist (role=tablist/tab/tabpanel, arrow
   keys). Deep links: `#cns`, `#pns`, and `?s=<structure id>` selects a structure and its tab.
   Each tab opens with the division's overview from nervous.json (summary + cited points).
3. 3D viewer: OrbitControls, lights, each structure in its group's colour, skeleton as a faint
   context mesh. Tapping a mesh selects its structure (raycast; ignore drags). Selected structure:
   bright, framed by the camera with a smooth move (respect prefers-reduced-motion), others dimmed
   but visible. Controls (buttons with text labels): Whole body, Head and neck, Front, Back, Left
   side, Right side, Skeleton on/off, Left/Right/Both sides. Canvas has an aria-label and the page
   is fully usable from the list without the canvas.
4. Structure list for the active tab: groups from the manifest as collapsible sections (nested by
   `parent`), a search box that filters by name, a count per group. Tapping a group shows all its
   structures highlighted and the group's lesson. 53 nerves sit in "Brachial plexus": keep that
   list scannable (collapsed by default, search works across collapsed groups).
5. Lesson panel: title, Beginner/Expert switch (remember it in localStorage under
   `neuroapp.nervous.v1`, try/catch), summary, points with numbered citation links that open the
   source list entry (source citation text + URL with rel="noopener noreferrer" target="_blank"),
   "Clinical notes" with the line "Educational use only, not medical advice.", and "Check
   yourself" questions (tap an option, see right/wrong and the explanation; no scores saved).
6. Footer credit, always visible on the page: "3D models: Z-Anatomy (CC BY-SA 4.0), based on
   BodyParts3D. Changes: nerves drawn as tubes, brain and skeleton simplified." with a link to
   `https://github.com/Z-Anatomy/Models-of-human-anatomy` and to the licence
   `https://creativecommons.org/licenses/by-sa/4.0/`. Add the line "Shapes are a teaching model of
   one body, not a measurement of yours."
7. Phone first (375 px wide): viewer on top (about 45vh), tabs + list + lesson below, no
   horizontal scroll, touch targets at least 44 px. Desktop: viewer left, panel right.
8. Performance: build geometries once; switch tabs by changing material opacity/colour, not by
   rebuilding. Use `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`. Render on demand
   (only when the camera moves or something changes), not a permanent animation loop.

## Rules
- `textContent` only for anything that comes from JSON; never innerHTML with data. No alert/
  confirm/prompt. No external requests of any kind. No new dependencies, no build step.
- Write no anatomical facts yourself. All facts come from nervous.json. UI words only.
- Never call the app AI-powered. Simple and never overwhelming.
- Declare const/let before first use. One inline `<script type="module">`.
- When done, run `node --check` on the extracted script (write it to a temp file under /tmp) and
  fix any syntax error. Finish with a short report: what you built, what you could not check.
