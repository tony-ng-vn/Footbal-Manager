#!/bin/bash
set -eu
O=$(cd "$(dirname "$0")" && pwd)
D=$(dirname "$O")
F=$D/feet/follow-through
W=$D/watch
L=research/phase1/skinned
export D O F W L
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0
export SKINNED_MODULES="$HOME/Desktop/Footbal-Manager/node_modules"
exec "$HOME/.local/bin/agent-process" run --name phase1-skinned --ttl 58 -- python3 "$D/slot.py" python3 "$O/timed.py" "$@"
