#!/bin/bash
set -eu
D=$(cd "$(dirname "$0")" && pwd)
R=$(dirname "$D")
E="$R/encounter"
L=research/phase1/duel
export D R E L UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0
export SKINNED_MODULES="$HOME/Desktop/Footbal-Manager/node_modules"
exec "$HOME/.local/bin/agent-process" run --name phase1-duel --ttl 58 -- python3 "$R/slot.py" python3 "$D/timed.py" "$@"
