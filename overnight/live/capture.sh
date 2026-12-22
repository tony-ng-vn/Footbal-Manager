#!/bin/bash
set -euo pipefail
if (( $(date +%s) - ADMISSION_START > 6 )); then echo "Not enough time for teardown. No browser launched." >&2; exit 2; fi
export LAB_CPU_SECONDS=27
export GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
test -x "$GAME_CHROMIUM"
test "$(shasum -a 256 research/phase1/skinned/hardware.mjs | cut -d ' ' -f 1)" = dc5102d1ce89d4f112f4bee89405dbdd8addaae26d3daee1bebe265ac33c28a3
test ! -e "$L/evidence/browser"
python3 "$D/processes.py"
python3 "$L/freeze.py" --check
test -s "$P/Start here.html"
mkdir "$L/evidence/browser"
exec node --single-threaded "$L/capture.mjs"
