#!/bin/bash
# From the repo root, inside an approved low-priority admission.
# Supply a new directory and optionally the trusted episode receipt.
set -euo pipefail
out=${1:?Give a new output directory}
lab=research/phase1/candidate
test -f "$lab/pack.mjs"
test ! -e "$out" && test ! -L "$out" || { echo 'Choose a new output directory.' >&2; exit 1; }
mkdir "$out"
export UV_THREADPOOL_SIZE=1 RAYON_NUM_THREADS=1
if [[ $# == 2 ]]; then
  cp "$2" "$out/episodes.json"
else
  unset FULL_JOINT
  tmp=$(mktemp -d "$out/comparison.XXXXXX")
  trap 'rm -f "$tmp/before" "$tmp/after"; rmdir "$tmp"' EXIT
  node --single-threaded --import "./$lab/original.mjs" "$lab/evidence.mjs" "$tmp/before" 0 1 2 3
  node --single-threaded "$lab/evidence.mjs" "$tmp/after" 0 1 2 3
  node --single-threaded "$lab/compare.mjs" "$out/episodes.json" "$tmp/before" "$tmp/after"
fi
node --single-threaded --input-type=module - "$out/episodes.json" <<'JS'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const sha=createHash('sha256').update(readFileSync(process.argv[2])).digest('hex')
assert.equal(sha,'2d17de2b5ed3da59a79eedde71561e3707b2ab5ade85de50dfc18efbbe8d0688',
  'Different evidence. Verify the base, patches and recorded Node version before packaging.')
JS
node --single-threaded "$lab/pack.mjs" "$out/Player Lab.html" "$out/episodes.json"
