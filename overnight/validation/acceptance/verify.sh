#!/bin/bash
# Verify the saved comparison in a private temporary index, without playing a match.
set -euo pipefail
A="$(cd "$(dirname "$0")" && pwd)"
D="$(cd "$A/../.." && pwd)"
cd "$(git rev-parse --show-toplevel)"
if test "${PHASE1_METER_THIS_RUN:-}" = "yes"; then
  command=(python3 "$A/meter.py" offline-final python3 "$A/offline.py")
else
  command=(python3 -c 'import resource,subprocess,sys
resource.setrlimit(resource.RLIMIT_CPU,(33,33))
sys.exit(subprocess.run([sys.executable,sys.argv[1]],timeout=34).returncode)' "$A/offline.py")
fi
exec "$HOME/.local/bin/agent-process" run --name phase1-offline-acceptance --ttl 105 -- \
  python3 "$D/slot.py" "${command[@]}"
