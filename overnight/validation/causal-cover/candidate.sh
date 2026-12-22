#!/bin/bash
# Launch the unchanged external scorer while resolving the game from the candidate root.
set -eu
if [ "$#" -ne 1 ]; then
  echo 'Usage: bash candidate.sh /absolute/path/to/clean/candidate' >&2
  exit 2
fi
C=$(cd "$(dirname "$0")" && pwd -P)
D=$(cd "$C/../.." && pwd -P)
root=$(cd "$1" && pwd -P)
test -f "$root/src/eleven/match.ts"
test -s "$C/verified/development.json"
out=$(mktemp -d "${TMPDIR:-/tmp}/football-cover.XXXXXXXX")
echo "Candidate reports in $out" >&2
exec "$HOME/.local/bin/agent-process" run --name phase1-validation-candidate --ttl 40 -- \
  python3 "$D/slot.py" bash "$C/score.sh" "$root" "$out"
