#!/bin/bash
set -euo pipefail
P=$(cd "$(dirname "$0")" && pwd)
O=$(dirname "$P")
D=$(dirname "$O")
S=$O/stance
R=$D/receipts
F=$D/feet/follow-through
L=research/phase1/skinned
A=research/phase1/stance
B=research/phase1/release
export D O S R F L A B P
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
export SKINNED_MODULES="$HOME/Desktop/Footbal-Manager/node_modules"
export START=$(date +%s)
exec "$HOME/.local/bin/agent-process" run --name phase1-skinned-release --ttl 39 -- python3 "$D/slot.py" python3 "$P/timed.py" "$@"
