#!/bin/bash
set -euo pipefail
date -u
test ! -e "$C/Player Lab.mp4.part.mp4"
test ! -e node_modules && test ! -L node_modules
/bin/ps -axo pid=,ppid=,etime=,comm= | grep -E 'Google Chrome$|ffmpeg$|chromium$|playwright' || true
/usr/sbin/sysctl -n kern.memorystatus_vm_pressure_level
/usr/bin/pmset -g therm | head -10
python3 -B - "$C" <<'PY'
import subprocess as sp,sys,re
from pathlib import Path
c=Path(sys.argv[1])
names=["Google Chrome","ffmpeg","chromium","playwright"]
after=sp.check_output(["/bin/ps","-axo","pid=,ppid=,etime=,comm="],text=True)
def ids(lines):return {int(row.split()[0]) for row in lines.splitlines() if any(row.rstrip().endswith(name) for name in names) and row.split()[0].isdigit()}
old=ids((c/"preflight.log").read_text())
now=ids(after)
print("Initial Chrome or encoder IDs",old,"remaining",now,"new browser or encoder processes",now-old)
assert not now-old
print("Temporary module link and partial MP4 absent")
PY
