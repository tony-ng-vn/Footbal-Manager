#!/bin/bash
set -eu
W=$(cd "$(dirname "$0")" && pwd)
D=$(dirname "$W")
P="$D/integration/portable"
export W D P
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0
exec "$HOME/.local/bin/agent-process" run --name phase1-watch --ttl 60 -- python3 "$D/slot.py" python3 "$W/timed.py" "$@"
