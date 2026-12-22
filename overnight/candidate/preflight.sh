#!/bin/bash
set -euo pipefail
test -x "$GAME_CHROMIUM"
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git diff --check
test ! -e "$C/Player Lab.mp4"
test ! -e "$C/Player Lab.mp4.part.mp4"
python3 -B - "$C" <<'PY'
from pathlib import Path
import hashlib,json,sys,os
c=Path(sys.argv[1])
for name,expected in json.loads((c/"inputs.json").read_bytes())['files'].items():
 assert hashlib.sha256(Path(name).read_bytes()).hexdigest()==expected,name
assert hashlib.sha256((c/"episodes.json").read_bytes()).hexdigest()=='2d17de2b5ed3da59a79eedde71561e3707b2ab5ade85de50dfc18efbbe8d0688'
print("29 pinned sources unchanged. Episodes unchanged. CPUs",os.cpu_count(),"load",os.getloadavg()[0])
PY
git apply --reverse --check "$P/watch/watch.patch"
ffmpeg -hide_banner -h encoder=h264_videotoolbox 2>&1 | grep -E 'Encoder h264_videotoolbox|allow_sw|require_sw'
ffprobe -version | sed -n '1p'
/usr/sbin/sysctl -n kern.memorystatus_vm_pressure_level
/usr/bin/pmset -g therm | head -10
/bin/ps -axo pid=,ppid=,etime=,comm= | grep -E 'Google Chrome$|ffmpeg$|chromium$|playwright' || true
df -h "$C" | tail -1
date -u
node --version
node --single-threaded --check "$L/browser.mjs"
node --single-threaded --input-type=module - <<'JS'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {session} from './research/phase1/candidate/record.ts'
import {shots} from './research/phase1/watch/film.mjs'
import {getPriority} from 'node:os'
import assert from 'node:assert/strict'
const receipt=JSON.parse(read(process.env.C+'/parity-'+process.env.PARITY+'.json'))
const html=read(process.env.C+'/Player Lab.html')
const sha=createHash('sha256').update(html).digest('hex')
assert.equal(sha,receipt.htmlSha256)
const lab=session()
console.log({priority:getPriority(),sha,plan:shots(lab.plays)})
for(const pkg of ['typescript','vite','playwright-core','three']) console.log(pkg,JSON.parse(read('node_modules/'+pkg+'/package.json')).version)
JS
