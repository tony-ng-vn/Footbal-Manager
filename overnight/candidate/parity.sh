#!/bin/bash
set -eu
node --single-threaded "$L/verify.mjs" "$C/Player Lab.html" "$C/episodes.json" > "$C/$1.json"
grep -E 'seed|events|poses|hits|maxBall|cues|htmlSha' "$C/$1.json"
