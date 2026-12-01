#!/usr/bin/env python3
"""Apply convert_atlas.add_cerebellar_lobes() to the existing atlas-manifest.json,
without re-converting the meshes (convert_atlas.py does the same step on a full run).
Safe to run more than once.

    python3 scripts/add_cerebellar_lobes.py
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from convert_atlas import MANIFEST, add_cerebellar_lobes  # noqa: E402

with open(MANIFEST) as fh:
    manifest = json.load(fh)
add_cerebellar_lobes(manifest)
with open(MANIFEST, "w") as fh:
    json.dump(manifest, fh, indent=1)
print("updated", os.path.relpath(MANIFEST))
