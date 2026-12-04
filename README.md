# Gyrafold — learn the human brain in 3D

Gyrafold is a free, offline, browser-based 3D brain atlas for **learning** neuroanatomy.
Rotate a whole human brain built from 328 real anatomical structures, click any part to
see what it is and how it connects, take guided tours, and quiz yourself with spaced
review that adapts to what you know.

It is designed for two kinds of learners at once:

- **Complete beginners.** Start with a short welcome, a "Brain 101" tour, plain-language
  summaries, and a glossary that explains terms like *anterior* or *gyrus* when you hover them.
- **Experts.** Switch to expert depth: subfields, pathways, Brodmann areas, clinical notes,
  and the full 328-structure quiz pool.

Every factual statement in the lessons cites an open, checkable source.

**Live demo:** https://gyrafold.com/ (works in any modern desktop browser;
the first load downloads about 15 MB of 3D models, which are then kept for offline use).

> Educational use only. Not medical advice. The underlying atlas is not FDA-reviewed and
> is not intended for clinical use.

## Features

**Explore**
- Click or search any of 328 structures; the camera frames it and a breadcrumb shows where
  it sits (Brain › prosencephalon › telencephalon › … › left hippocampus).
- Standard anatomical views (anterior, posterior, left, right, superior, inferior) and an
  orientation compass.
- Sagittal, coronal and axial cutting planes; left/right/midline hemisphere toggles;
  isolate a structure or a whole group such as a lobe.
- **Open brain** hides one half so deep structures can be seen and clicked, and **Other half**
  (shown while the brain is open) swaps which half is hidden; **Whole brain** appears as soon
  as anything is selected or moved and returns everything to the start in one tap. **Site home** leaves the atlas for the welcome page.
- The 58 cerebellar lobules have readable names (for example "Vermis, lobule VI"), and the
  anterior, posterior and flocculonodular lobes can be shown as regions. Regions come first
  in search results.
- Cut faces are solid, with a section view and orientation markers; tap a cut face to name
  what it shows.
- Surgeon's-eye view, a layer-by-layer peel from the scalp inwards, approach routes to a
  deep structure (depth and straight-line distance measured on the atlas), step-through
  dissections, and leader-line labels.
- Shareable deep links, e.g. `atlas-viewer.html#left_hippocampus`, plus start links:
  `?start=tour` opens the Brain 101 tour, `?start=quiz` starts a quick quiz, and
  `?level=beginner|some|expert` sets the lesson depth.

**Learn**
- Lessons at beginner or expert depth, each point with numbered citations.
- Clickable connections (for example, hippocampus → fornix → anterior thalamus).
- Glossary tooltips and guided tours that ask you to *predict* before they explain.
- Pathway tours that trace a signal through the atlas: seeing, hearing and touch.
- **Neuron mode** (`neuron.html`): a clickable 3D neuron with every part explained at two
  levels, step-by-step animations of the action potential, myelin and the synapse, an
  input-summation playground, a comparison with an artificial neuron, and a quiz.
- **Artificial neuron mode** (`artificial.html`): the artificial side of Neuron mode. It teaches
  the weighted sum, activation functions, a comparison with the biological neuron, a deep
  network and how it trains, with a quiz. A Biological/Artificial switch links the two pages.
- **Real scans** (`scans.html`): the atlas's own T1 and T2 MRI volumes, slice by slice in
  three planes. Tap a spot to name the structure there, or show all labels.
- **Nervous system** (`nervous.html`): the brain, spinal cord and nerves in one 3D body, with a
  Central (CNS) and a Peripheral (PNS) tab, cited lessons at two levels and check questions. A
  Pathways tab lights up a route step by step (for example touch from the hand to the cortex).
- **Brain-imaging guide** (`imaging.html`): what MRI, DTI, CT, fMRI, PET, EEG and MEG
  measure, a time-against-space trade-off chart, an EEG electrode and rhythm explorer, and
  a "which tool would you use?" quiz.
- Every page has one named button that returns it to its starting state: Whole brain, Whole
  neuron, Whole network, Starting values, All methods, and Back to start.

**Practice**
- *Find it*: the app names a structure, you click it on the brain.
- *Name it*: the app highlights a structure, you pick its name. Distractors include the
  same structure on the other side, so you learn laterality.
- *Function* questions drawn from the cited lessons.
- Spaced review (Leitner boxes: same session, 1, 3, 7, 21 days) with confidence ratings;
  confident mistakes are re-taught immediately.
- A mastery map colors the brain by how well you know each part.

**Works on phones**
- On screens up to 760 px wide the panel becomes a bottom sheet: drag or tap its handle to
  show just the tabs, half the screen, or nearly all of it.
- One finger rotates, two fingers pinch to zoom, a tap selects; the brain re-centres in the
  space above the sheet, and quiz questions sit below the brain so it stays visible.

## Why it works this way

The practice design follows two well-replicated findings: retrieving information beats
re-reading it, and spacing practice over time beats cramming. In anatomy specifically,
distributed retrieval practice produced the best recall in Dobson, Perez, and Linderholm
(2017). Gyrafold therefore teaches a structure first, then asks you to retrieve it, then
brings it back at growing intervals.

Dobson, J. L., Perez, J., & Linderholm, T. (2017). Distributed retrieval practice promotes
superior recall of anatomy information. *Anatomical Sciences Education, 10*(4), 339–347.
https://doi.org/10.1002/ase.1668

## Quick start

You need Python 3 (already on macOS and most Linux systems). No accounts, no API keys,
nothing to install.

```bash
git clone https://github.com/giovannicallahan/gyrafold.git
cd gyrafold/viewer/public
python3 -m http.server 8080 --bind 127.0.0.1
```

Then open http://127.0.0.1:8080/ in Chrome, Edge, Firefox or Safari. The welcome page links into the
atlas; you can also open http://127.0.0.1:8080/atlas-viewer.html directly.
(Opening the HTML file directly from disk will not work; browsers block loading the 3D
models from `file://`.)

Your learning progress is stored only in your own browser (`localStorage`).

## Rebuilding the 3D models (optional)

The converted models are already in `viewer/public/models/`: 328 single `.glb` files and
two compressed packs (`brain.*.gfpk`, `extras.*.gfpk`, about 15 MB together) that the brain
page loads first, falling back to the single files. To regenerate them:

1. Download the atlas: https://www.openanatomy.org/atlases/nac/brain-2017-01.zip and unzip
   it into the repository root as `brain-2017-01/`.
2. `pip install vtk`
3. `python3 scripts/convert_atlas.py`
4. `python3 scripts/pack_models.py` to rebuild the two packs (needs numpy).

`scripts/pack_scans.py` builds the Real scans images, `scripts/pack_depth.py` the depth and
approach-route measurements, and `scripts/add_cerebellar_lobes.py` the readable lobule names
and the three cerebellar lobe groups (also applied by the converter).

The converter accounts for every source file (exported, byte-identical duplicate, curve,
unmapped, or failed), keeps the atlas's original coordinates, and writes
`viewer/public/atlas-manifest.json`.

## Project layout

```
scripts/convert_atlas.py         VTK -> glTF converter and manifest builder
scripts/add_cerebellar_lobes.py  readable lobule names and cerebellar lobe groups
scripts/pack_models.py           builds the two compressed model packs
scripts/pack_scans.py            builds the Real scans images from the MRI volumes
scripts/pack_depth.py            depth and approach-route measurements
scripts/export_zanatomy.py       Blender script: exports the Z-Anatomy nervous system
scripts/pack_nervous.py          builds the nervous-system model pack and its manifest
scripts/check_atlas_samples.py   3-mesh sanity check (shared reader/writer)
scripts/tests/                   content validators and browser tests
viewer/public/index.html         the welcome page
viewer/public/atlas-viewer.html  the brain atlas (Three.js, no build step)
viewer/public/neuron.html        neuron mode (content/neuron.json)
viewer/public/artificial.html    artificial neuron mode (content/ann.json)
viewer/public/imaging.html       brain-imaging guide (content/imaging.json)
viewer/public/scans.html         real MRI scans (scans/)
viewer/public/nervous.html       nervous system: CNS and PNS (content/nervous.json, models_nervous/)
viewer/public/atlas-manifest.json  structure names, hierarchy, colors, RadLex IDs
viewer/public/models/            328 binary glTF meshes and two compressed packs
viewer/public/content/learning.json  cited lessons, glossary, tours, questions
viewer/public/content/atlas-depth.json  depth and route measurements per structure
viewer/public/sw.js              offline cache; bump VERSION on every release
viewer/public/vendor/            pinned three.js r160 and self-hosted fonts
docs/tasks/                      the build specifications used during development
```

## Content and accuracy

`content/learning.json` is a **pilot**: 141 topics, 20 glossary terms and 6 tours, citing
92 sources. Each statement is paraphrased from and cited to its source, mostly StatPearls
and other NCBI Bookshelf chapters and open-access journal articles, with OpenStax for the
earliest lessons. Content should be checked against its sources before being marked
reviewed. Corrections are welcome as issues.

Check the content files after any edit:

```bash
cd scripts/tests
python3 validate_content.py ../../viewer/public/content/learning.json
python3 test_artificial_content.py
```

## Security and privacy

- Runs entirely on your machine; no network calls except loading its own files.
- three.js and the fonts are vendored instead of loaded from a CDN; three.js is pinned by checksum.
- All text from data files is escaped before display; a Content Security Policy limits
  what the page may load.
- No analytics, cookies, accounts or personal data.

## Deploying the demo

The demo is served by GitHub Pages from the `gh-pages` branch, which holds only the
contents of `viewer/public/`. After changing the app on `main`, publish it with:

Before publishing, change `VERSION` at the top of `viewer/public/sw.js` (for example to today's date).
The app works offline from saved copies of its files, and a new version tells browsers to fetch fresh ones.
The 3D models are saved separately and are not downloaded again.

```bash
git subtree split --prefix viewer/public -b gh-pages-tmp
git push -f origin gh-pages-tmp:gh-pages
git branch -D gh-pages-tmp
```

## License

The code and lesson text written for this project are released under the
[MIT License](LICENSE). Third-party material keeps its own license: the 3D models
and manifest derived from the SPL/NAC Brain Atlas are under the 3D Slicer license,
three.js is MIT, and cited works remain under their publishers' terms. See
[NOTICE.md](NOTICE.md).

## Credits

- 3D anatomy: SPL/NAC Multi-modality MRI-based Atlas of the Brain (Halle et al., 2017),
  Surgical Planning Laboratory, Brigham and Women's Hospital, under the 3D Slicer license.
  See [NOTICE.md](NOTICE.md).
- MRI scans on the Real scans page: the same atlas release.
- Spinal cord, nerves, brain outline and skeleton on the Nervous system page: adapted from
  Z-Anatomy (Gauthier Kervyn and Marcin Zielinski), built on BodyParts3D, under CC BY-SA 4.0.
  These model files keep that license. See [NOTICE.md](NOTICE.md).
- Rendering: [three.js](https://threejs.org) (MIT).
- Fonts: Atkinson Hyperlegible Next and Bricolage Grotesque (SIL Open Font License 1.1).
- Lesson sources: StatPearls and other NCBI Bookshelf chapters, open-access journal articles and OpenStax (CC BY 4.0), and for the artificial side *Dive into Deep Learning* (Zhang, Lipton, Li and Smola; CC BY-SA 4.0).

Built by Giovanni Callahan.
