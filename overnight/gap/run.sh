#!/bin/bash
set -eu
export G="$(cd "$(dirname "$0")" && pwd)"
export P="$(dirname "$G")" S="$G/source/research/phase1/gap"
export TRANSFER_DIR="$P/transfer"
export TRANSFER_PACKAGE="${TRANSFER_PACKAGE:-$HOME/Desktop/Footbal-Manager/package.json}"
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
export GIT_TERMINAL_PROMPT=0
exec "$HOME/.local/bin/agent-process" run --name phase1-gap --ttl 120 -- python3 "$P/slot.py" python3 "$G/meter.py" "$@"
