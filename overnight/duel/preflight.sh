#!/bin/bash
set -euo pipefail
node --check "$L/capture.mjs"
node --check "$L/film.mjs"
test -x '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
ffmpeg -hide_banner -h encoder=h264_videotoolbox 2>&1 | grep -E 'Encoder |allow_sw|require_sw'
echo "CPU load, memory level and thermal state"
/usr/bin/uptime
/usr/sbin/sysctl -n hw.ncpu kern.memorystatus_vm_pressure_level
/usr/bin/pmset -g therm
echo "Processes with a browser capture or hardware encoder signature"
python3 "$D/processes.py"
echo "Source digest and current checkout"
git rev-parse HEAD
git status --short
shasum -a 256 research/phase1/skinned/hardware.mjs
cmp "$D/evidence/surface-audit.json" "$D/evidence/surface.json"
echo "Regenerate with the event order caption"
node "$L/pack.mjs" "$E" "$D/First touch.html"
node --single-threaded "$L/bundle.mjs" "$D/First touch.html"
