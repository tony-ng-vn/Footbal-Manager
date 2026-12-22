#!/bin/sh
set -eu
V=$(cd "$(dirname "$0")" && pwd)
T=$(dirname "$V")
D=$(dirname "$T")
label=$1
shift
export UV_THREADPOOL_SIZE=1 BLIS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
test ! -e "$V/time-$label.txt"
"$HOME/.local/bin/agent-process" run --name phase1-turf --ttl 600 -- python3 "$D/slot.py" python3 "$T/meter.py" "$V/time-$label.txt" "$@"
