#!/usr/bin/env bash
# Use the published opt-in player and its original match audit together.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
source cloud/env.sh
set -u
lab=research/receiver-scanning
sub=$lab/integration
reference=d79c6bc6ed40bbb965a199721b3ca57f4b315c16
case "${1:-check}" in
  pilot) panels=(pilot) ;;
  measure) panels=(ordinary unfamiliar) ;;
  check) panels=(pilot ordinary unfamiliar) ;;
  inspect) panels=() ;;
  *) echo 'Use pilot, measure, check or inspect [seed].' >&2; exit 2 ;;
esac
source "$lab/study-engine.sh" --library
prepare_receiver_engine "$reference"
if [[ "${1:-check}" == inspect ]]; then
  node --single-threaded "$trial/integration/inspect.ts" "${2:-42}"
  exit
fi
git archive "$reference" -- research/small-match/evaluation | tar -xf - -C "$fixture/$reference"
node --test "$trial"/integration/*.test.ts
for panel in "${panels[@]}"; do
  node --single-threaded "$trial/integration/compare.ts" "$panel"
  if [[ "${1:-check}" == check ]]; then
    cmp "artifacts/scanning/integration/$panel.json" "$sub/results/$panel.json"
  fi
done
