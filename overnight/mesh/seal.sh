#!/bin/bash
set -eu
M="$(cd "$(dirname "$0")" && pwd)"
E="$(dirname "$M")"
export PYTHONDONTWRITEBYTECODE=1 MESH_SEAL_START="$(date +%s)"
exec /usr/bin/time -p "$HOME/.local/bin/agent-process" run --name phase1-mesh-seal --ttl 32 -- python3 "$E/slot.py" python3 "$M/seal.py"
