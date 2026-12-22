set -euo pipefail
[ "$1" = 1 ] || [ "$1" = 2 ] || exit 2
test ! -e "$P/hardware-$1.json"
test ! -e "$P/Stance.mp4"
shasum -a 256 -c --quiet "$P/before-capture.sha256"
export GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export LAB_CPU_SECONDS=32
test -x "$GAME_CHROMIUM"
python3 "$P/processes.py"
elapsed=$(( $(date +%s)-START ))
if (( elapsed>5 )); then echo "Queued for $elapsed seconds. No browser opened. Reserve shutdown time."; exit 75; fi
echo "Private hardware capture attempt $1. Queue $elapsed seconds."
node --single-threaded "$B/capture.mjs" "$S/inputs/traces.json.gz" "$P/Stance.html" "$P/timeline.json" "$P/stills" "$P/hardware-$1.json" "$P/Stance.mp4"
python3 "$P/processes.py"
