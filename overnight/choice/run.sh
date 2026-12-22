#!/bin/bash
set -eu
O=$(cd "$(dirname "$0")" && pwd)
P=$(dirname "$O")
export O P C="$P/candidate" M="$P/manager" R="$P/receipts" L=research/phase1/choice
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0
export WATCH_MODULES="${WATCH_MODULES:-$HOME/Desktop/Footbal-Manager/node_modules}"
export GIT_TERMINAL_PROMPT=0 GIT_HTTP_LOW_SPEED_LIMIT=100 GIT_HTTP_LOW_SPEED_TIME=5
exec "$HOME/.local/bin/agent-process" run --name phase1-choice --ttl 110 -- python3 -B "$P/slot.py" python3 -B "$O/timed.py" "$@"
