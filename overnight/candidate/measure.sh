#!/bin/bash
set -eu
label=$1
shift
node --single-threaded --import "./$L/original.mjs" "$L/evidence.mjs" "$C/$label-before.temp" "$@" > "$C/$label-original.log"
FULL_JOINT="$P/receipts/full/joint" node --single-threaded "$L/evidence.mjs" "$C/$label-after.temp" "$@" > "$C/$label-joint.log"
cat "$C/$label-joint.log"
