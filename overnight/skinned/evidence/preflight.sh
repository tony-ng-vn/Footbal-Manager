set -euo pipefail
date -u
node --single-threaded --check "$L/hardware.mjs"
node --single-threaded --input-type=module -e 'import {chromium} from "playwright-core"; console.log(chromium.name())'
git hash-object "$L/hardware.mjs"
/usr/sbin/sysctl -n kern.memorystatus_vm_pressure_level
/usr/bin/pmset -g therm
ffmpeg -hide_banner -h encoder=h264_videotoolbox | grep -E 'Encoder |allow_sw|require_sw|realtime'
ffprobe -hide_banner -version | head -1
