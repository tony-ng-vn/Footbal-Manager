#!/bin/bash
# For a separately authorized local repeat on the original machine.
# Use a single case at a time and keep the archived ledger unchanged.
set -euo pipefail
export M="$(cd "$(dirname "$0")" && pwd)" T=research/phase1/mesh
export E="$(dirname "$M")"
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export MESH_RECEIPT="$E/transfer/receipt-2201.json.gz"
export TRANSFER_PACKAGE="$HOME/Desktop/Footbal-Manager/package.json"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 PYTHONDONTWRITEBYTECODE=1 GIT_OPTIONAL_LOCKS=0
cd $EXPERIMENT_CHECKOUT
exec /usr/bin/time -p "$HOME/.local/bin/agent-process" run --name phase1-mesh-replay --ttl 32 -- python3 "$E/slot.py" bash "$M/replay-body.sh" "${1:-principal}"
