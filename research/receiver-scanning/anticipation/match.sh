#!/usr/bin/env bash
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
source cloud/env.sh
set -u
lab=research/receiver-scanning
case "${1:-check}" in
  measure|check) ;;
  *) echo 'Use measure for a fresh report or check to reproduce it.' >&2; exit 2 ;;
esac
source "$lab/study-engine.sh"
prepare_receiver_engine 4cf477e4c002f33519d969471191f8025826baa2
out=artifacts/scanning/anticipation
mkdir -p "$out"
node --single-threaded "$trial/anticipation/match-cues.ts" > "$fixture/match-cues.json"
if [[ "${1:-check}" == check ]]; then
  cmp "$fixture/match-cues.json" "$lab/anticipation/results/match-cues.json"
fi
mv "$fixture/match-cues.json" "$out/match-cues.json"
