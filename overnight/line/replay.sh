#!/bin/bash
set -euo pipefail
exchange=$(cd "$(dirname "$0")" && pwd)
root=${LINE_ROOT:-$EXPERIMENT_CHECKOUT}
exec /bin/bash "$root/research/phase1/line/replay.sh" "$exchange" "$@"
