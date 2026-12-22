#!/bin/bash
set -eu
G=$(cd "$(dirname "$0")" && pwd)
D=$(dirname "$(dirname "$G")")
R=research/phase1/animation/grounding
export D G R
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0
exec "$HOME/.local/bin/agent-process" run --name phase1-animation-grounding --ttl 39 -- python3 "$D/slot.py" python3 -B "$G/meter.py" "$@"
