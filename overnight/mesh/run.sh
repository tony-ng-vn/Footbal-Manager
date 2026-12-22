#!/bin/bash
set -eu
export M="$(cd "$(dirname "$0")" && pwd)"
export E="$(dirname "$M")" O="$(dirname "$M")/transfer"
export D="$O/later" L=research/phase1/later P=research/phase1/transfer T=research/phase1/mesh
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export TRANSFER_PACKAGE="$HOME/Desktop/Footbal-Manager/package.json"
export MESH_RECEIPT="$O/receipt-2201.json.gz"
export MESH_STARTED="$(date +%s)"
exec /usr/bin/time -p "$HOME/.local/bin/agent-process" run --name phase1-mesh --ttl 32 -- python3 "$E/slot.py" python3 "$M/meter.py" "$@"
