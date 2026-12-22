#!/bin/bash
set -eu
S=$(cd "$(dirname "$0")" && pwd)
L=$(dirname "$S")
P=$(dirname "$L")
export P L S E="$P/encounter" D="$P" H="$P/shoe" F=research/phase1/surface W=research/phase1/surface
export SKINNED_MODULES="$HOME/Desktop/Footbal-Manager/node_modules"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 PYTHONDONTWRITEBYTECODE=1 GIT_OPTIONAL_LOCKS=0
export ADMISSION_START=$(date +%s)
exec "$HOME/.local/bin/agent-process" run --name phase1-surface --ttl 38 -- python3 -B "$P/slot.py" python3 -B "$S/charge.py" "$@"
