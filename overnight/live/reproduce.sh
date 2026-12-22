#!/bin/bash
# Run as one short guarded job with the workspace as the current directory.
set -euo pipefail
d=$(mktemp -d "$L/reproduce.XXXXXXXX")
trap 'rm -f "$d/Play the duel.html" "$d/proof.json" "$d/chronology.jsonl.gz" "$d/readback.json" "$d/controls.json"; rmdir "$d"' EXIT
python3 "$L/freeze.py" --check
node --single-threaded "$F/pack.mjs" "$d/Play the duel.html"
cmp "$d/Play the duel.html" "$L/Play the duel.html"
node --single-threaded "$F/proof.mjs" "$d"
cmp "$d/proof.json" "$L/evidence/proof.json"
cmp "$d/chronology.jsonl.gz" "$L/evidence/chronology.jsonl.gz"
node --single-threaded "$F/readback.mjs" "$d" > "$d/readback.json"
cmp "$d/readback.json" "$L/evidence/readback.json"
node --single-threaded "$F/reference.mjs" "$d" controls
cmp "$d/controls.json" "$L/evidence/corrected/controls.json"
shasum -a 256 "$d"/*
python3 "$L/freeze.py" --check
echo 'The submitted page, chronology, proof, readback and 58 controls rebuilt byte for byte.'
