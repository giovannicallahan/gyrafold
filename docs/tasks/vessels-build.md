# Blood vessels layer: build report

Pack: `viewer/public/models_nervous/nervous.72f93883b1.gfpk`, 2,558,229 bytes (before: nervous.6a26468ec2.gfpk, 2,247,428; +310 KB). Old file deleted by the pack script after the manifest was written. 416 meshes, 231 structures (41 new), 35 groups (18 new).

## Changed
- `scripts/vessel_groups.py` (new): the object list, group ids/names/kind, M2/M3 spelling aliases, radius scale.
- `scripts/export_zanatomy.py`: vessels exported from "5: Cardiovascular system" (72 objects), arteries x1.5, veins/sinuses x2.0 of the 0.5 mm source bevel (all source bevels are 0.5 mm). Nerve output is bit-identical to before (583 objects compared; shared .l/.r curve data is still widened per object as before, only vessels are widened once).
- `scripts/pack_nervous.py`: group `vessels` (division `blood`) plus 17 child groups with `kind` artery/vein; structures get `division: "blood"`, `kind`. Top-level `vesselKinds`. Vessel meshes are left out of `bounds` so camera views are unchanged. Existing structures, groups and bounds verified identical. Aborts if a vessel id clashes with an existing structure.
- `viewer/public/nervous.html`: CSS ~L108-112; toggle `#ves-btn` L260 and legend L267; Blood supply tab L278 and panel L293; constants L340-345; storage L384; tab/selection hooks; `applyLook` L1286 area; pick logic L1499; `setVessels` L1529.
- `NOTICE.md`: vessel paragraph in the Z-Anatomy changes list.

## Behaviour
Layer hidden by default; storage key `neuroapp.nervous.vessels.v1` ('1'/'0', try/catch). Opening the Blood supply tab, or selecting a vessel by list, search, 3D tap or `?s=` link, turns it on (not remembered). Turning it off clears a vessel selection. Cerebrum, cerebellum, brainstem and meninges go to 0.28 opacity while it is on and nothing is selected; a tap through the see-through brain picks the vessel behind it. Legend text "Arteries" / "Veins and sinuses"; each vessel group in the list carries that text, and the lesson shows "Type: ...". With no topic, a vessel shows name, group, type and "No lesson yet." Overview uses "Blood supply" (reads `overview.blood` if present).

## Structure ids (slug of name; .l/.r share one structure)
Group -> structures: internal-carotid: internal-carotid-artery, left-common-carotid-artery (left only), right-common-carotid-artery (right only), ophthalmic-artery. vertebral: vertebral-artery. basilar: basilar-artery, medial-/lateral-pontine-branches-of-basilar-artery. circle-of-willis: anterior-communicating-artery (midline mesh), posterior-communicating-artery. anterior-cerebral: anterior-cerebral-artery, pericallosal-artery, callosomarginal-artery, frontal-branches-of-callosomarginal-artery, orbitofrontal-branches-of-anterior-cerebral-artery. middle-cerebral: middle-cerebral-artery-m1-segment, insular-branches-of-middle-cerebral-artery-m2, middle-cerebral-artery-m3-segment, parietal-/temporal-branches-of-middle-cerebral-artery. lenticulostriate: proximal-/distal-lateral-striate-branches. posterior-cerebral, superior-cerebellar, aica, pica, anterior-spinal: anterior-spinal-artery. middle-meningeal: middle-meningeal-artery, accessory-branch-of-middle-meningeal-artery. superior-sagittal-sinus: superior-/inferior-sagittal-sinus, straight-sinus. transverse-sigmoid-sinus: transverse-sinus, sigmoid-sinus, occipital-sinus. cavernous-sinus: cavernous-sinus (mesh), anterior-/posterior-intercavernous-sinus, superior-/inferior-petrosal-sinus. internal-jugular: internal-jugular-vein.

## Missing
None; every listed object exists.

## Not verified (no browser)
Visual look and colour contrast, tab strip wrapping at 375 px (font shrink at <=480 px added), legend wrapping, vessel thickness and visibility, opacity of the brain, pick-through behaviour, storage restore, deep links. `node --check` passed on the module script. `test_pwa.py` could not run (no playwright module). `sw.js` untouched; its VERSION still needs a bump by the lead (the pack file name changed).
