#!/bin/bash
set -euo pipefail
out=$(cd "$(dirname "$0")" && pwd)
base=$(cd "$out/../.." && pwd)
export PHASE1_DEPS="${PHASE1_DEPS:-$HOME/Desktop/Footbal-Manager}"
export UV_THREADPOOL_SIZE=1
export NODE_DISABLE_COMPILE_CACHE=1
export GIT_OPTIONAL_LOCKS=0
name=$1
shift
echo "[$name] $(date -u '+%FT%TZ')" >> "$out/cpu.log"
ulimit -t 26
# Allow for the advisory lock queue. Start a separate 30 s wall timer upon admission.
/usr/bin/time -ap -o "$out/cpu.log" "$HOME/.local/bin/agent-process" run --name "phase1-reuse-pose-$name" --ttl 150 -- python3 -B "$base/slot.py" python3 -B "$out/admitted.py" "$@"
