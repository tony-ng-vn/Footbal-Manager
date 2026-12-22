#!/bin/sh
# Package or inspect archived results. This entry point cannot start a match.
set -eu
d=$(CDPATH='' cd -- "$(dirname "$0")" && pwd)
export QUIET_OUT="${QUIET_OUT:-$d}"
export QUIET_EXCHANGE="${QUIET_EXCHANGE:-$(dirname "$QUIET_OUT")}"
export PYTHONDONTWRITEBYTECODE=1
unset NODE_OPTIONS NODE_COMPILE_CACHE
if [ -x "$HOME/.nvm/versions/node/v24.13.0/bin/node" ]; then export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"; fi
exec "$HOME/.local/bin/agent-process" run --name phase1-quiet-package --ttl 150 -- python3 -B "$QUIET_EXCHANGE/slot.py" python3 -B "$d/package.py" "$@"
