set -eu
python3 "$P/processes.py"
node --single-threaded "$B/ticks.mjs" "$S/inputs/traces.json.gz" "$P/film/ticks.txt"
TMPDIR="$P/film" bash "$B/video-check.sh"
node --single-threaded "$B/pack.mjs" "$S/inputs/traces.json.gz" "$P/rounds/duplicate.html"
cmp "$P/rounds/duplicate.html" "$P/Stance.html"
rm "$P/rounds/duplicate.html"
printf 'Reproduced the exact HTML.\n'
shasum -a 256 "$B"/* "$P/Stance.html" "$P/timeline.json" "$L/hardware.mjs" > "$P/before-capture.sha256"
