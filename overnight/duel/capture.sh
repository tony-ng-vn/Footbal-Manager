#!/bin/bash
set -euo pipefail
if (( $(date +%s) - START > 5 )); then echo "Insufficient slot time. No browser launched." >&2; exit 2; fi
export LAB_CPU_SECONDS=39
export GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
test -x "$GAME_CHROMIUM"
test -d "$1"
python3 "$D/processes.py" >&2
exec node --single-threaded "$L/capture.mjs" "$D/First touch.html" "$@"
