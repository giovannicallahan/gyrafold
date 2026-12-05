"""The blood vessels shown on the Nervous system page: which Z-Anatomy objects, in which group.

Shared by export_zanatomy.py (runs inside Blender) and pack_nervous.py. The group ids are a fixed
contract with the lesson content (nervous.json topics attach through applies_to.groups); do not rename.
Objects come from the source collection "5: Cardiovascular system". Names ending .l / .r are sides.
"""
import re

CV_COLLECTION = "5: Cardiovascular system"
RADIUS_SCALE = {"artery": 1.5, "vein": 2.0}   # x the source bevel depth (0.5 mm); the nerves use 2.0
KIND_NAME = {"artery": "Arteries", "vein": "Veins and sinuses"}

# (group id, group name, kind, canonical object names)
GROUPS = [
    ("vessel-internal-carotid", "Carotid arteries", "artery",
     ["Internal carotid artery", "Left common carotid artery", "Right common carotid artery", "Ophthalmic artery"]),
    ("vessel-vertebral", "Vertebral arteries", "artery", ["Vertebral artery"]),
    ("vessel-basilar", "Basilar artery and pontine branches", "artery",
     ["Basilar artery", "Medial pontine branches of basilar artery", "Lateral pontine branches of basilar artery"]),
    ("vessel-circle-of-willis", "Circle of Willis connecting arteries", "artery",
     ["Anterior communicating artery", "Posterior communicating artery"]),
    ("vessel-anterior-cerebral", "Anterior cerebral artery and branches", "artery",
     ["Anterior cerebral artery", "Pericallosal artery", "Callosomarginal artery", "Frontal branches of callosomarginal artery",
      "Orbitofrontal branches of anterior cerebral artery"]),
    ("vessel-middle-cerebral", "Middle cerebral artery and branches", "artery",
     ["Middle cerebral artery (M1-segment)", "Insular branches of middle cerebral artery (M2)", "Middle cerebral artery (M3 segment)",
      "Parietal branches of middle cerebral artery", "Temporal branches of middle cerebral artery"]),
    ("vessel-lenticulostriate", "Lateral striate (lenticulostriate) branches", "artery",
     ["Proximal lateral striate branches", "Distal lateral striate branches"]),
    ("vessel-posterior-cerebral", "Posterior cerebral artery", "artery", ["Posterior cerebral artery"]),
    ("vessel-superior-cerebellar", "Superior cerebellar artery", "artery", ["Superior cerebellar artery"]),
    ("vessel-aica", "Anterior inferior cerebellar artery", "artery", ["Anterior inferior cerebellar artery"]),
    ("vessel-pica", "Posterior inferior cerebellar artery", "artery", ["Posterior inferior cerebellar artery"]),
    ("vessel-anterior-spinal", "Anterior spinal artery", "artery", ["Anterior spinal artery"]),
    ("vessel-middle-meningeal", "Middle meningeal artery", "artery",
     ["Middle meningeal artery", "Accessory branch of middle meningeal artery"]),
    ("vessel-superior-sagittal-sinus", "Sagittal and straight sinuses", "vein",
     ["Superior sagittal sinus", "Inferior sagittal sinus", "Straight sinus"]),
    ("vessel-transverse-sigmoid-sinus", "Transverse, sigmoid and occipital sinuses", "vein",
     ["Transverse sinus", "Sigmoid sinus", "Occipital sinus"]),
    ("vessel-cavernous-sinus", "Cavernous and petrosal sinuses", "vein",
     ["Cavernous sinus", "Anterior intercavernous sinus", "Posterior intercavernous sinus", "Superior petrosal sinus", "Inferior petrosal sinus"]),
    ("vessel-internal-jugular", "Internal jugular vein", "vein", ["Internal jugular vein"]),
]
# the source spells these differently on the left and right
ALIASES = {"Insular branches of middle cerebral artery (M2-segment)": "Insular branches of middle cerebral artery (M2)",
           "Middle cerebral artery (M3-segment)": "Middle cerebral artery (M3 segment)"}
SIDE_PREFIX = {"Left common carotid artery": "left", "Right common carotid artery": "right"}

BY_NAME = {n: (gid, kind) for gid, _, kind, names in GROUPS for n in names}


def split(raw):
    """Source object name -> (canonical name, side or None), or None if it is not one of the vessels."""
    m = re.search(r"\.(l|r)$", raw)
    base = raw[:m.start()] if m else raw
    side = {"l": "left", "r": "right"}[m.group(1)] if m else SIDE_PREFIX.get(base)
    base = ALIASES.get(base, base)
    return (base, side) if base in BY_NAME else None
