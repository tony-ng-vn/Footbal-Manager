set -eu
node --single-threaded "$L/report.mjs" "$D" > "$D/report.json"
python3 -B "$D/compact.py" > "$D/compact.log"
python3 -B "$D/examples.py" > "$D/examples.log"
