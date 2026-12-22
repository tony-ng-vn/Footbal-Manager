#!/bin/bash
set -eu
node --single-threaded "$L/geometry.mjs" >"$C/geometry-final.json"
cmp "$C/geometry-matched.json" "$C/geometry-final.json"
node --single-threaded "$L/continuity.mjs" "$C/time-map.json" >"$C/continuity.json"
head -101 "$C/continuity.json"
tail -35 "$C/continuity.json"
