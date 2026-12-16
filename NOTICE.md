# Notices and third-party attribution

The MIT License in `LICENSE` covers only material written for this project
(the scripts, the viewer pages, and the lesson text in
`viewer/public/content/learning.json`). Third-party material below keeps its own license.

Gyrafold bundles or derives from the following third-party material. Each keeps its own license.

## SPL/NAC Brain Atlas (3D models)

`viewer/public/models/*.glb`, `viewer/public/models_sample/*.glb` and
`viewer/public/atlas-manifest.json` are **modified versions** derived from the
SPL/NAC Multi-modality MRI-based Atlas of the Brain, release `brain-2017-01`.

> All or portions of this licensed product (such portions are the "Software") have been obtained under license from The Brigham and Women's Hospital, Inc. and are subject to the following terms and conditions:
> see [`third_party/spl-brain-atlas/SLICER-LICENSE.txt`](third_party/spl-brain-atlas/SLICER-LICENSE.txt).

Modifications made by this project (`scripts/convert_atlas.py`):

- Surface meshes (`.vtk`, binary legacy format) were triangulated and re-encoded as binary glTF 2.0 (`.glb`). Vertex coordinates are unchanged (RAS atlas space).
- 31 source files that are byte-identical copies of other files were not converted.
- Structure names, colors, group hierarchy and RadLex IDs were copied into `atlas-manifest.json` from the atlas's `atlasStructure.json` and label table.
- The 58 cerebellar lobule models and their 8 zone groups were given a readable `display_name` derived from the atlas labels (the original names and ids are unchanged), and three groups not present in the atlas were added by grouping lobules by number: anterior lobe (I-V), posterior lobe (VI-IX) and flocculonodular lobe (vermal lobule X only; the atlas does not label the flocculus). See `scripts/add_cerebellar_lobes.py`.

`viewer/public/scans/*` (the Real scans page) is also a **modified version** of files from the same release, made by `scripts/pack_scans.py`:

- The 1 mm T1 and T2 MRI volumes (`volumes/imaging/A1_grayT1-1mm_resample.nrrd`, `A1_grayT2-1mm_resample.nrrd`) were cropped to the head, scaled from 16-bit to 8-bit brightness and stored as WebP images holding every horizontal slice.
- The label map (`volumes/labels/hncma-atlas.nrrd`) was cropped the same way and stored losslessly as a PNG; label values are unchanged.
- `scans.json` lists the label values with the structure names and colours already in `atlas-manifest.json`.

`viewer/public/content/atlas-depth.json` is **derived from** the same release by `scripts/pack_depth.py`: for each brain structure, its depth below the brain's outer surface, the shortest straight line from the scalp, and three fixed straight routes (from above, from the front, from the nearer side), measured on the label map and the T1 volume. It holds measurements only, no image data.

### Printable models

`viewer/public/print/*.zip` (the Printable models page, `print.html`) are **modified versions** of the same atlas models, made by `scripts/export_print.py` from `viewer/public/models/*.glb`. Each zip holds binary STL files in millimetres (atlas RAS space), a `README.txt` with the citation and a list of what was changed, and `LICENSE.txt`, which is the 3D Slicer License (`third_party/spl-brain-atlas/SLICER-LICENSE.txt`) preceded by the sentence quoted above. They are for research and education, not for clinical use.

Modifications: structures were grouped into parts using the group hierarchy in `atlas-manifest.json` (the ventricles are left out of the whole-brain set; the left superior temporal sulcus is listed with the temporal lobe, not the frontal lobe as the manifest has it); vertices at the same position were merged and zero-area triangles removed; floating pieces of fewer than 100 triangles next to a larger piece of the same structure were deleted; each structure was simplified by edge collapse (quadric error metric, topology kept) to keep the files small; inside-out closed shells were flipped. Nothing was smoothed, filled or repaired. Most parts are not watertight, and `print.html` and the zip READMEs say so.

The fourth zip, `gyrafold-brain-solid.zip`, is also a **modified version**, and a stronger change. Its parts (the hemispheres, cerebellum, brainstem, thalamus and each side's basal nuclei) were rebuilt as one closed solid each: the simplified atlas surfaces were voxelised on a 0.8 mm grid, the inside was filled, the largest connected piece was kept, the volume was blurred slightly (Gaussian, 1 voxel) and a new surface was drawn with marching cubes. This fills the inside and any gap between neighbouring gyri narrower than about 1.6 mm and rounds off fine folds, so these are outer-shape models, not segmented ones. Cortex, white matter, nuclei and ventricles are no longer separate parts, and surfaces can differ from the atlas by around a millimetre. The same README, licence and citation are in that zip.

`viewer/public/assets/brain-hero.bin` (the turning brain on the home page) is a **modified version** of the same atlas models: the four outer solids from `gyrafold-brain-solid.zip` joined and reduced to about 26,000 triangles by `scripts/export_hero_brain.py`, with a per-vertex shade value. Same licence and conditions as above.

`viewer/public/print/print-manifest.json` holds the measured triangle counts, sizes and watertight results shown on that page.

Citation: Halle, M., Talos, I.-F., Jakab, M., Makris, N., Meier, D., Wald, L. L., Fischl, B., & Kikinis, R. (2017). *Multi-modality MRI-based atlas of the brain* [Data set]. Surgical Planning Laboratory, Brigham and Women's Hospital. http://www.spl.harvard.edu/publications/item/view/1265

The atlas was developed with support from the National Institutes of Health under grants P41 EB015902/RR/NIBIB (Neuroimage Analysis Center), P41 RR013218/RR/NCRR and R01 MH050740/MH/NIMH, and a Google Research Grant.

**The atlas is for research and education. It is not FDA-reviewed, and clinical use is neither recommended nor advised.** No endorsement by Brigham and Women's Hospital or the atlas contributors is implied.

Original download: https://www.openanatomy.org/atlases/nac/brain-2017-01.zip (not included in this repository).

## Z-Anatomy (3D models of the spinal cord, nerves, brain outline and skeleton)

`viewer/public/models_nervous/*.gfpk` (the Nervous system page) is **adapted from** Z-Anatomy,
"The libre 3D atlas of anatomy" by Gauthier Kervyn and Marcin Zielinski, file `Startup.blend` dated
2023-05-02, from https://github.com/Z-Anatomy/Models-of-human-anatomy.

**These model files are licensed under the Creative Commons Attribution-ShareAlike 4.0
International License** (https://creativecommons.org/licenses/by-sa/4.0/), not under this project's
MIT License. Anyone who redistributes or adapts them must keep this credit and the same license.
See `viewer/public/models_nervous/LICENSE.txt`.

Credits required by Z-Anatomy:

- "Z-Anatomy - The libre 3D atlas of anatomy - CC-BY-SA 4.0"
- "BodyParts3D - The Database Center for Life Science - CC-BY-SA 2.1 Japan" (the model Z-Anatomy is
  built on; https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html)
- Z-Anatomy states that it also used as reference, or included and adapted, "Brainder" and "White
  matter" from the University of Washington and "Cranial Nerves and Foramina - by University of
  Dundee, CAHID - CC-BY 4.0".

Not used: the parts of Z-Anatomy that it lists under non-commercial licenses (the inner ear and
the kidney), the eyes and ears, text labels, and every system other than the nervous system, the
skeleton and the blood vessels listed below.

Changes made by this project (`scripts/export_zanatomy.py`, `scripts/pack_nervous.py`):

- Nerves are curves in the source. They were turned into tubes at twice the source radius.
- The brain (cerebrum, cerebellum, midbrain, pons, medulla oblongata) and the skeleton are shown
  for orientation only: their parts were merged and simplified by vertex clustering. The thalamus,
  hypothalamus, precentral and postcentral gyri, geniculate bodies, colliculi, red nucleus, optic
  chiasm and tract, and fifteen cranial nerve nuclei are kept as separate, unsimplified parts.
- Blood vessels from the source's "5: Cardiovascular system" collection are included (41 entries,
  72 objects): the carotid, vertebral, basilar, cerebral, cerebellar, spinal, ophthalmic, communicating and
  middle meningeal arteries and their listed branches (arteries), and the sagittal, straight, transverse,
  sigmoid, occipital, cavernous, intercavernous and petrosal sinuses and the internal jugular vein (veins).
  The exact object list is in `scripts/vessel_groups.py`. Vessels are curves in the source; they were
  turned into tubes at 1.5 times (arteries) or 2 times (veins and sinuses) the source radius of 0.5 mm.
  The cavernous sinuses and the anterior communicating artery are meshes and were used as they are.
  The page shows them red (arteries) and blue (veins and sinuses), hidden until switched on.
- Axes were changed from +Z up to +Y up; units stay metres. Positions were stored at 16-bit precision.
- Left and right objects of one structure share one list entry. Nerves are listed by plexus or
  nerve family following the source's collection tree, with these corrections: the sural nerves,
  the pudendal nerve, the nerve to quadratus femoris and the posterior femoral cutaneous nerve are
  listed under the sacral plexus. The source's "Automatic division" label is not used.

`viewer/public/content/nervous-manifest.json` lists the structure names from the same file.
No endorsement by Z-Anatomy, BodyParts3D or their authors is implied. The models are a teaching
aid and are not for clinical use.

Original download: `Z-Anatomy.zip` in the repository above (not included in this repository).

## three.js

`viewer/public/vendor/three/` contains unmodified files from three.js r160 (npm `three@0.160.1`,
integrity `sha512-Bgl2wPJypDOZ1stAxwfWAcJ0WQf7QzlptsxkjYiURPz+n5k4RBDLsq+6f9Y75TYxn6aHLcWz+JNmwTOXWrQTBQ==`),
MIT License, copyright 2010-2023 three.js authors. See `viewer/public/vendor/three/LICENSE`.

## brainchop

`viewer/public/vendor/brainchop-1.1.7/` contains unmodified files from brainchop (npm `@brainchop/core@1.1.7`,
integrity `sha512-C86Np1LLjBSXfMGwqH5zmdit5Op59G7TAh4UvlnKyAzYw58Hq6LGBkTKmDW3zOzl9TTxFD7bOj3flmSwVggp4g==`,
source https://github.com/neuroneural/brainchop-core, tag `v1.1.7`), MIT License, copyright 2024-2026 spikedoanz,
Sergey Plis. Only the files the site uses are included: the library, the `mindmap-fast` and `mindsnap` models, and their
WebGL2 builds. `SHA256SUMS` in that folder lists a checksum for each file and was added for this project. See `LICENSE`
and `THIRD_PARTY_NOTICES.md` in the same folder; the second carries the notices for the code brainchop builds on
(niimath, BSD 2-Clause; NIfTI I/O, public domain).

It is used by `open-scan.html`, which runs it on the visitor's own computer. brainchop's README asks research that uses
it to cite the relevant papers:

1. **MindGrab (`mindgrab` skull stripping; this model is not included here):** Fani, A., Doan, M., Le, I., Fedorov, A., Hoffmann, M., Rorden, C., & Plis, S. (2026). *MindGrab: A spectrally-motivated architecture for accessible deep learning in neuroimaging.* **NeuroImage**, 338, 122074. [DOI: 10.1016/j.neuroimage.2026.122074](https://doi.org/10.1016/j.neuroimage.2026.122074)
2. **BrainChop Edge Ecosystem:** Plis, S. M., Masoud, M., Hu, F., Hanayik, T., Ghosh, S. S., Drake, C., Newman-Norlund, R., & Rorden, C. (2024). *Brainchop: Providing an edge ecosystem for deployment of neuroimaging artificial intelligence models.* **Aperture Neuro**, 4. [DOI: 10.52294/001c.123059](https://doi.org/10.52294/001c.123059)
3. **Original BrainChop Software Paper:** Masoud, M., Hu, F., & Plis, S. (2023). *Brainchop: In-browser MRI volumetric segmentation and rendering.* **Journal of Open Source Software**, 8(83), 5098. [DOI: 10.21105/joss.05098](https://doi.org/10.21105/joss.05098)

The README says citations for MindMap and MindSnap, the two models used here, will be added upon publication.

## Fonts

`viewer/public/vendor/fonts/` contains the Atkinson Hyperlegible Next and Bricolage Grotesque variable fonts (latin subset,
from the Fontsource npm packages `@fontsource-variable/atkinson-hyperlegible-next` and
`@fontsource-variable/bricolage-grotesque` 5.3.0), licensed under the SIL Open Font License 1.1.
The license texts are in the same folder.

## Learning content sources

`viewer/public/content/learning.json` contains original summaries written for this project.
Each statement cites its source. Sources include OpenStax *Anatomy and Physiology 2e* and
*Introduction to Behavioral Neuroscience* (CC BY 4.0; access for free at https://openstax.org)
and StatPearls chapters on the NCBI Bookshelf. No source text is reproduced beyond short terms.
The content is educational and is not medical advice.

`viewer/public/content/ann.json` contains original summaries written for this project. Each
statement cites its source. The source is *Dive into Deep Learning* by Aston Zhang, Zachary C.
Lipton, Mu Li and Alexander J. Smola (https://d2l.ai), licensed CC BY-SA 4.0. No source text is
reproduced beyond short terms and formulas.

## Home page scroll story

`viewer/public/assets/story-points.bin` holds points sampled from the Z-Anatomy nervous system
models (CC BY-SA 4.0, credited above) and from one slice of the brain atlas label map, made by
`scripts/export_story_points.py`. `viewer/public/assets/story-matcap.webp` is a chrome ball
rendered by `scripts/make_story_matcap.py` in Blender, lit by Blender's bundled "city" studio
light by Greg Zaal (Poly Haven), which is CC0.
`viewer/public/assets/story-cog-a.bin` and `story-cog-b.bin` hold the cognition story's point cloud,
made by `scripts/export_story_cloud.py`: the brain points are sampled from `assets/brain-hero.bin`
(itself made from the printable brain solids listed above); the neuron, network and signal lines
are drawn by the script.
