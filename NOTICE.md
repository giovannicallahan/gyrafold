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

Citation: Halle, M., Talos, I.-F., Jakab, M., Makris, N., Meier, D., Wald, L. L., Fischl, B., & Kikinis, R. (2017). *Multi-modality MRI-based atlas of the brain* [Data set]. Surgical Planning Laboratory, Brigham and Women's Hospital. http://www.spl.harvard.edu/publications/item/view/1265

The atlas was developed with support from the National Institutes of Health under grants P41 EB015902/RR/NIBIB (Neuroimage Analysis Center), P41 RR013218/RR/NCRR and R01 MH050740/MH/NIMH, and a Google Research Grant.

**The atlas is for research and education. It is not FDA-reviewed, and clinical use is neither recommended nor advised.** No endorsement by Brigham and Women's Hospital or the atlas contributors is implied.

Original download: https://www.openanatomy.org/atlases/nac/brain-2017-01.zip (not included in this repository).

## three.js

`viewer/public/vendor/three/` contains unmodified files from three.js r160 (npm `three@0.160.1`,
integrity `sha512-Bgl2wPJypDOZ1stAxwfWAcJ0WQf7QzlptsxkjYiURPz+n5k4RBDLsq+6f9Y75TYxn6aHLcWz+JNmwTOXWrQTBQ==`),
MIT License, copyright 2010-2023 three.js authors. See `viewer/public/vendor/three/LICENSE`.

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
