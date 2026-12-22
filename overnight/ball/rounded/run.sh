#!/bin/sh
set -eu
OUT=$(cd "$(dirname "$0")" && pwd -P)
export OUT
export UV_THREADPOOL_SIZE=1
export NODE_DISABLE_COMPILE_CACHE=1
name=$1
shift
printf '%s %s\n' "$(date -u '+%FT%TZ')" "$name $*" >> "$OUT/jobs.log"
exec "$HOME/.local/bin/agent-process" run --name phase1-ball-rounded --ttl 600 -- python3 "$OUT/../../slot.py" python3 "$OUT/measure.py" "$name" "$@"
