#!/bin/bash
set -eu
node --single-threaded --import "./$L/original.mjs" "$L/survey.mjs" 0 > "$C/trial-original.json"
node --single-threaded "$L/survey.mjs" 0 > "$C/trial-joint.json"
cat "$C/trial-joint.json"
