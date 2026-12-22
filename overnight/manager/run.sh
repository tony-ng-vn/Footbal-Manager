#!/bin/bash
set -eu
O=$(cd "$(dirname "$0")" && pwd)
D=$(dirname "$O")
export O D R="$D/receipts" M=research/phase1/manager
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0
export GIT_TERMINAL_PROMPT=0 GIT_HTTP_LOW_SPEED_LIMIT=100 GIT_HTTP_LOW_SPEED_TIME=5
# This TTL includes the shared lock queue. timed.py enforces the 29 s
# per-job limit and aggregate accounting after the guard admits the job.
exec "$HOME/.local/bin/agent-process" run --name phase1-manager --ttl 180 -- python3 -B "$D/slot.py" python3 -B "$O/timed.py" "$@"
