#!/usr/bin/env bash
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
source cloud/env.sh
set -u
lab=research/receiver-scanning
sub=$lab/anticipation
case "${1:-check}" in
  pilot|measure|check) ;;
  *) echo 'Use pilot for a smoke test, measure for a fresh report or check to compare the complete results.' >&2; exit 2 ;;
esac
source "$lab/study-engine.sh"
study="$trial"
prepare_receiver_engine "$contact_engine"
boots="$trial"
prepare_receiver_engine "$turf_engine"
node --single-threaded "$sub/transfer.ts" "$study" "$boots" "$trial" "${1:-check}"
if [[ "${1:-check}" == check ]]; then
  cmp artifacts/scanning/anticipation/contact.json "$sub/results/contact.json"
fi
