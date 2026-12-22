#!/bin/sh
set -eu
P=$(cd "$(dirname "$0")" && pwd)
export PAIRED_TASK="$1"
shift
exec "$HOME/.local/bin/agent-process" run --name "phase1-paired-$PAIRED_TASK" --ttl 300 -- python3 -B "$P/../slot.py" python3 -B "$P/budget.py" "$@"
