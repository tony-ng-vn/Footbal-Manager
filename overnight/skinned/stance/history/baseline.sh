set -eu
shasum -a 256 -c "$F/frozen.sha256"
shasum -a 256 "$O/skinned.patch" "$F/traces.json.gz" "$O/evidence/skin.json" "$P/held-out.jsonl.gz"
cmp "$R/sole-bound.mjs" "$A/sole-bound.mjs"
node --single-threaded "$S/original/sole-controls.mjs"
node --single-threaded "$S/original/sole-probe.mjs" "$L" "$D" "$1"
python3 -B "$R/sole-check.py" "$1"
python3 "$S/compare.py" "$R/sole-scan-03.json" "$1"
