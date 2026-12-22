#!/bin/bash
set -euo pipefail
test -x "$GAME_CHROMIUM"
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git ls-files --error-unmatch research/contact/surface.ts
git diff --quiet HEAD -- src public
git apply --reverse --check "$W/watch.patch"
(cd "$W" && shasum -a 256 -c SHA256SUMS)
node --check "$L/capture.mjs"
ffmpeg -hide_banner -h encoder=h264_videotoolbox 2>&1 | grep -E 'Encoder h264_videotoolbox|allow_sw|require_sw'
ffprobe -version | head -1
/usr/sbin/sysctl -n kern.memorystatus_vm_pressure_level
/usr/bin/pmset -g therm | head -10
/bin/ps -axo pid=,ppid=,etime=,comm= | grep -E 'Google Chrome$|ffmpeg$|chromium$|playwright' || true
df -h "$R" | tail -1
node --input-type=module - <<'JS'
import {getPriority,loadavg,cpus} from 'node:os'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const path = process.env.R+'/'
const read = file => readFileSync(path + file)
const sha = file => createHash('sha256').update(read(file)).digest('hex')
const map=JSON.parse(read('time-map.json'))
assert.equal(sha('First time.html'),map.sha256)
assert.equal(sha('replay.json.gz'),map.recording)
assert.equal(JSON.parse(read('surfaces.json')).frameCount,map.frames)
assert.ok(JSON.parse(read('lens3.json')).every(r=>!(r.misses+r.bodyMisses+r.otherMisses)))
console.log({cores:cpus().length,load:loadavg()[0],nice:getPriority(),frames:map.frames,duration:map.duration,file:map.sha256})
JS
