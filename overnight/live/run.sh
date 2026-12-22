#!/bin/bash
set -eu
L=$(cd "$(dirname "$0")" && pwd)
P=$(dirname "$L")
export L P E="$P/encounter" D="$P/duel" F=research/phase1/live
export SKINNED_MODULES="$HOME/Desktop/Footbal-Manager/node_modules"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 PYTHONDONTWRITEBYTECODE=1 GIT_OPTIONAL_LOCKS=0
export ADMISSION_START=$(date +%s)
exec "$HOME/.local/bin/agent-process" run --name phase1-live --ttl 42 -- python3 -B "$P/slot.py" python3 -B "$L/charge.py" "$@"
