#!/bin/bash
# Repeat one bounded, authorized comparison. The study itself uses its original ledger.
set -euo pipefail
O="$(cd "$(dirname "$0")" && pwd)"
E="$(dirname "$O")"
L=research/phase1/transfer
cd $EXPERIMENT_CHECKOUT
if [ "$#" -gt 1 ] || { [ "$#" -eq 1 ] && [ "$1" != "--prefixes" ]; }; then
  echo 'Use bash repeat.sh [--prefixes]' >&2
  exit 2
fi
scratch="$(mktemp -d "$O/repeat-XXXXXXXX")"
export TRANSFER_LEDGER="${TRANSFER_LEDGER:-$scratch/cpu.jsonl}"
export TRANSFER_PREFIX_OUTPUT="$scratch"
function transfer_repeat_job() {
  bash "$O/run.sh" "repeat-$1" "${@:2}"
}
echo "Temporary outputs in $scratch"
transfer_repeat_job freeze python3 -B "$O/freeze.py" check
transfer_repeat_job tests node --single-threaded --import "$O/three.mjs" --test --test-isolation=none --test-concurrency=1 "$L/transfer.test.mjs" tests/body.test.ts tests/turf.test.ts
transfer_repeat_job proof node --single-threaded "$L/run.mjs" proof "$scratch" "$O/original.json.gz" "$E/feet/follow-through/traces.json.gz"
transfer_repeat_job original node --single-threaded "$L/run.mjs" original "$scratch" "$O/original.json.gz"
transfer_repeat_job heldout node --single-threaded "$L/run.mjs" heldout "$scratch"
transfer_repeat_job exception node --single-threaded "$O/positive.mjs" "$scratch/early.json"
if [ "${1:-}" = "--prefixes" ]; then
  for seed in 83167 2201 2202 2203 2204 2205; do
    transfer_repeat_job "prefix-$seed" node --single-threaded "$O/extended.mjs" "$seed"
  done
fi
transfer_repeat_job compare python3 -B "$O/confirm.py" "$scratch" "$@"
if [ "$TRANSFER_LEDGER" = "$scratch/cpu.jsonl" ]; then
  cat "$scratch/cpu.jsonl"
  rm "$scratch/cpu.jsonl"
fi
rmdir "$scratch"
echo 'PASS. The original receipt, early entry, contact probes, diagnostic views and both opening sets match byte for byte.'
