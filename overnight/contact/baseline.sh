#!/bin/bash
set -euo pipefail
export E="$P/encounter"
PY=$REPO/research/.venv/bin/python
node --single-threaded --import "$O/local.mjs" "$E/baseline.mjs"
python3 -B "$E/solver-witness.py" --check
"$PY" -B "$P/receipts/strike-audit.py"
python3 -B "$P/receipts/pinch-ideal.py"
scratch=$(mktemp -d "$O/baseline.XXXXXXXX")
mkdir "$scratch/receipts"
ln -s "$P/timing" "$scratch/timing"
cd "$scratch/receipts"
cp "$P/receipts/"{floor-probe.mjs,floor-check.py,floor-reference.py} .
cd - >/dev/null
node --single-threaded "$scratch/receipts/floor-probe.mjs"
"$PY" -B "$scratch/receipts/floor-check.py"
"$PY" -B "$scratch/receipts/floor-reference.py"
for name in floor-probe floor-findings floor-reference; do cmp "$P/receipts/$name.json" "$scratch/receipts/$name.json"; done
echo 'All three outputs reproduced byte for byte.'
unlink "$scratch/timing"
rm "$scratch/receipts/"{floor-probe.mjs,floor-check.py,floor-reference.py,floor-probe.json,floor-findings.json,floor-reference.json}
rmdir "$scratch/receipts" "$scratch"
