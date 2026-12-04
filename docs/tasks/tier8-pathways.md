# Task: Pathways on the Nervous system page

Owner's words: "being able to access parts of the system ... and have lesson on the parts, maybe how
it connects to brain"; "the idea is for each connection or part of the brain to light up creating a
path of a sort".

Read `CLAUDE.md` first. Two workers share this brief; each edits only its own file.

## Data (shared contract)

`viewer/public/content/nervous.json` gets one more top-level key, `pathways`. It may be missing or
empty; the page must then hide the Pathways tab's list and say "No pathways yet".

```
"pathways": [{
  "id": "kebab-id", "title": "Touch from the hand", "kind": "sensory" | "motor" | "autonomic" | "special",
  "direction": "to-brain" | "from-brain",
  "short": "one line under 90 characters",
  "summary": "two or three plain sentences",
  "steps": [{                       // 4 to 9, in the order the signal travels
    "title": "Median nerve",
    "structures": [{"id": "<structure id from nervous-manifest.json>", "side": "left" | "right"}],   // side optional
    "text": "one or two sentences on what happens at this step",
    "cite": ["sp_nbk..."]           // ids from the same file's "sources"
  }],
  "checks": [1 or 2 of {"q","options":[3 strings],"answer": index,"explain","cite"}]
}]
```
`side` picks one half of a paired structure (meshes carry `side` left/right/midline in the manifest);
leave it out for midline parts or when the side does not matter. Use it to show a crossing: for
example a right-hand nerve ending in the left cortex, only where the cited source states the crossing.

## Worker A: the page (`viewer/public/nervous.html` only)

Add a third tab, "Pathways" (hash `#paths`), beside Central and Peripheral.
- Tab panel: a list of route buttons (title, the `short` line, a small "to the brain" / "from the
  brain" label). No search needed.
- Choosing a route: every structure in its steps lights up IN ORDER, one step after another (about
  half a second per step), so the route draws itself from start to end; then all stay lit. Everything
  else goes very faint (both divisions, skeleton too). With reduced motion, light all at once.
  Honour a step's `side` (show only that half lit). Frame the whole route in view.
- Lesson panel for a route: title, summary, then the steps as a numbered list of buttons with the
  step text and its citation chips under each. Choosing a step makes that step's parts brightest
  (the rest of the route stays lit but dimmer), frames them, and marks the step `aria-current`.
  Buttons: "Previous step", "Next step", "Play again", "Whole route". Then the checks, as in lessons.
- Tapping a 3D part while a route is open: if the part belongs to the route, go to its step;
  otherwise behave as today (select the part, switch tab).
- A structure's own lesson gets a line "Part of these pathways:" with a button per route that uses
  it (from the data; nothing when none).
- Deep link `?p=<pathway id>#paths` (optional `&step=<n>`), written with `history.replaceState`
  like `?s=`. `?s=` links keep working.
- Keep the page's rules: no `innerHTML` with data, validate ids against the manifest and skip
  unknown ones, 44 px touch targets, keyboard reachable, no external requests, phone width 375 px
  without sideways scroll. Reuse the existing helpers (`el`, `citeButtons`, `frameBox`, `applyLook`,
  `setOpacity`, `moveCamera`, `buildCheck`). Do not change the pack format or other files.
- Finish with `node --check` on the inline scripts (extract them to temp files). Do not commit, serve
  or open a browser. Report what you changed and anything you could not finish.

## Worker B: the content (`viewer/public/content/nervous.json` only)

Sources: ONLY the saved chapters `z-anatomy-src/sources/NBK*.txt` (titles in
`z-anatomy-src/sources/TITLES.txt`). No web, no memory. Same sourcing rules as
`docs/tasks/tier7-nervous-content.md` ("Sourcing rules"); read that section.

1. Topics for the new structures in groups `brain-relays` and `brainstem-nuclei` of
   `nervous-manifest.json` (thalamus, precentral gyrus, postcentral gyrus, hypothalamus, geniculate
   bodies, optic chiasm and tract, colliculi, red nucleus, and the cranial nerve nuclei), same topic
   schema as the existing ones; one group topic for each of the two groups, and an own topic for a
   structure only where a saved chapter covers it. Do not change existing topics.
2. `pathways`: write each route below ONLY if the saved chapters support every step; otherwise drop
   the step or the route and say so. Every step's structure ids must exist in the manifest.
   - Moving the hand (voluntary movement to the arm): precentral gyrus, corticospinal tract through
     the brainstem, crossing, anterior horn, anterior root, brachial plexus, a named arm nerve.
   - Moving the foot: the same down to the lumbar and sacral plexus, sciatic and tibial nerve.
   - Touch and position sense from the hand: nerve, spinal ganglion, posterior root, gracile or
     cuneate fasciculus, medulla, thalamus, postcentral gyrus.
   - Pain and temperature: nerve, spinal ganglion, posterior horn, spinothalamic tract, thalamus,
     postcentral gyrus.
   - Position sense to the cerebellum: spinocerebellar tracts to the cerebellum.
   - Fight or flight: hypothalamus (only if a chapter says so), intermediolateral nucleus, anterior
     root, sympathetic trunk.
   - Seeing: optic nerve, optic chiasm, optic tract, lateral geniculate body, cerebrum.
   - Hearing: vestibulocochlear nerve, cochlear nuclei, inferior colliculus, medial geniculate body,
     cerebrum.
   - Moving the face: precentral gyrus, motor nucleus of the facial nerve, facial nerve.
   - Moving the tongue; swallowing and voice (nucleus ambiguus, vagus); moving the eyes; taste or
     organ sensation through the nucleus of the solitary tract: each only if supported.
   State a crossing (and use `side`) only where the chapter states it and says where.
3. Add every newly cited chapter to `sources` (same format as existing entries).
4. Run `python3 scripts/tests/validate_content.py viewer/public/content/nervous.json` (must print OK).

Report: routes written, routes or steps dropped and why, new topics, and any statement you are less
than sure the source supports.
