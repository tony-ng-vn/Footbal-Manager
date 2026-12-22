#!/bin/bash
set -euo pipefail
python3 -B "$C/closeout.py" > /dev/null
node --single-threaded "$C/receipt-check.mjs" | cmp - "$C/receipt-check.log"
python3 -B "$C/audit.py" | cmp - "$C/independent.json"
test ! -L node_modules
test ! -e node_modules
test ! -e "$C/Player Lab.mp4.part.mp4"
echo 'Source scope, copied scripts, receipt checks and summary still agree.'
date -u
/bin/ps -axo pid=,ppid=,etime=,comm= | grep -E 'Google Chrome$|ffmpeg$|chromium$|playwright' || true
