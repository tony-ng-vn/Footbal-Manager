set -eu
python3 "$P/processes.py"
TMPDIR="$P/film" bash "$B/video-check.sh" "$P/Stance.mp4" "$P/film/ticks.txt" "$P/film"
node --single-threaded "$B/ticks.mjs" "$S/inputs/traces.json.gz" "$P/film/visibility.json" "$P/film/luma.csv"
