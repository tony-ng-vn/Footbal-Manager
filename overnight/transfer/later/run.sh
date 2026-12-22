#!/bin/bash
set -eu
export D="$(cd "$(dirname "$0")" && pwd)"
export O="$(dirname "$D")"
export E="$(dirname "$O")"
export P=research/phase1/transfer L=research/phase1/later
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export TRANSFER_PACKAGE="$HOME/Desktop/Footbal-Manager/package.json"
exec "$HOME/.local/bin/agent-process" run --name phase1-transfer-later --ttl 36 -- python3 "$E/slot.py" python3 "$D/meter.py" "$@"
