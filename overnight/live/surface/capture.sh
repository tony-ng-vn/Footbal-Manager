#!/bin/bash
set -euo pipefail
# This guard runs only after the owner's explicit release of the Metal slot.
name="$1"
case "$name" in browser1|browser2) ;; *) exit 2;; esac
test ! -e "$S/evidence/$name"
export LAB_CPU_SECONDS=24
export GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
test -x "$GAME_CHROMIUM"
test "$(shasum -a 256 research/phase1/skinned/hardware.mjs | cut -d ' ' -f 1)" = dc5102d1ce89d4f112f4bee89405dbdd8addaae26d3daee1bebe265ac33c28a3
python3 -B "$P/duel/processes.py"
test -s "$S/Inspect the pass.html"
index=${name#browser}
test -s "$S/evidence/expected$index.json.gz"
if (( $(date +%s) - ADMISSION_START > 7 )); then echo "Too little time for cleanup. No launch." >&2; exit 2; fi
exec node --single-threaded "$W/hardware-check.mjs" "$S/Inspect the pass.html" "$S/evidence/$name" "$S/evidence/expected$index.json.gz" "$S/evidence/proof$index.json.gz"
