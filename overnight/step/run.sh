#!/bin/bash
set -euo pipefail
export S="$(cd "$(dirname "$0")" && pwd)"
export P="$(dirname "$S")" L=research/phase1/step
export TRANSFER_PACKAGE="${TRANSFER_PACKAGE:-$HOME/Desktop/Footbal-Manager/package.json}"
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export GIT_OPTIONAL_LOCKS=0 GIT_TERMINAL_PROMPT=0 PYTHONDONTWRITEBYTECODE=1
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1
exec "$HOME/.local/bin/agent-process" run --name phase1-step --ttl 125 -- python3 "$P/slot.py" python3 "$S/meter.py" "$@"
