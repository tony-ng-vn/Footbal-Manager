#!/bin/bash
set -eu
S=$(cd "$(dirname "$0")" && pwd)
O=$(dirname "$S")
D=$(dirname "$O")
F=$D/feet/follow-through
R=$D/receipts
P=$D/encounter/replay
L=research/phase1/skinned
A=research/phase1/stance
export D O S F R P L A
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
export SKINNED_MODULES="$HOME/Desktop/Footbal-Manager/node_modules"
exec "$HOME/.local/bin/agent-process" run --name phase1-skinned-stance --ttl 34 -- python3 "$D/slot.py" python3 "$S/timed.py" "$@"
