#!/bin/bash
set -euo pipefail
test "$CHOICE_METAL" = assigned
test ! -e "$O/stills"
test ! -e "$O/checks/metal.json"
export GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export LAB_CPU_SECONDS=20
browserState() {
  date -u
  /usr/sbin/sysctl -n kern.memorystatus_vm_pressure_level
  /usr/bin/pmset -g therm
  /bin/ps -axo pid,ppid,comm | awk '/\/Google Chrome$|\/Chromium$|\/ffmpeg$/'
}
browserState > "$O/checks/before-hardware.log"
code=0
node --single-threaded "$L/metal.mjs" "$O" >"$O/checks/metal.json" 2>"$O/checks/metal.log" || code=$?
browserState > "$O/checks/after-hardware.log"
cat "$O/checks/before-hardware.log" "$O/checks/after-hardware.log"
head -c 1000 "$O/checks/metal.log"
head -c 800 "$O/checks/metal.json"
tail -c 1550 "$O/checks/metal.json"
exit "$code"
