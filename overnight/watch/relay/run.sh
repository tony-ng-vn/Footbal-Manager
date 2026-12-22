#!/bin/bash
set -eu
R=$(cd "$(dirname "$0")" && pwd)
W=$(dirname "$R")
D=$(dirname "$W")
A="$D/redirect"
U="$D/receipts"
L=research/phase1/relay
export W R D A U L
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export WATCH_MODULES="$HOME/Desktop/Footbal-Manager/node_modules"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0
export GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export LAB_CPU_SECONDS=34
export RELAY_STARTED=$(date +%s)
exec "$HOME/.local/bin/agent-process" run --name phase1-watch-relay --ttl 40 -- python3 "$D/slot.py" python3 "$R/timed.py" "$@"
