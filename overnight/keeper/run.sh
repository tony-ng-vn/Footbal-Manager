#!/bin/bash
set -eu
export K="$(cd "$(dirname "$0")" && pwd)"
export D="$(dirname "$K")" S=research/phase1/keeper
export R="$D/receipts" M="$D/receipts/full/joint/2203"
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"
export UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 GIT_OPTIONAL_LOCKS=0
export QUEUED_AT=$(date +%s)
guard="$HOME/.local/bin/agent-process"
# The outer timer includes waiting on the shared lock. The admitted
# work has its own hard watchdog and a shorter, metered subprocess limit.
exec "$guard" run --name phase1-keeper-admission --ttl 140 -- python3 -B "$D/slot.py" \
  "$guard" run --name phase1-keeper --ttl 32 -- python3 -B "$K/time.py" "$@"
