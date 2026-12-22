#!/bin/sh
# Invoke from the reviewed checkout. The argument is a single job, never a batch.
set -eu
d=$(CDPATH='' cd -- "$(dirname "$0")" && pwd)
b=${QUIET_EXCHANGE:-"$(dirname "$(dirname "$d")")"}
export QUIET_EXCHANGE="$b" PYTHONDONTWRITEBYTECODE=1
unset NODE_OPTIONS NODE_COMPILE_CACHE
if [ -x "$HOME/.nvm/versions/node/v24.13.0/bin/node" ]; then export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"; fi
exec "$HOME/.local/bin/agent-process" run --name phase1-quiet --ttl 150 -- python3 -B "$b/slot.py" python3 -B "$d/meter.py" "$@"
