#!/bin/bash
set -euo pipefail
out=$(cd "$(dirname "$0")" && pwd)
export HEADING_DIR="$out" PHASE_DIR="$(dirname "$out")"
export UV_THREADPOOL_SIZE=1 NODE_DISABLE_COMPILE_CACHE=1 GIT_OPTIONAL_LOCKS=0
export NODE_BIN="$HOME/.nvm/versions/node/v24.13.0/bin/node"
job=$1
shift
case $job in *[!a-z0-9-]*|'') exit 2;; esac
if [[ "$1" == node ]]; then shift; set -- "$NODE_BIN" --single-threaded "$@"; fi
set -C
"$HOME/.local/bin/agent-process" run --name "phase1-heading-$job" --ttl 125 -- python3 -B "$PHASE_DIR/slot.py" python3 -B "$out/admit.py" "$job" "$@" >"$out/$job.log" 2>&1
