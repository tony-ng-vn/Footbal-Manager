#!/bin/bash
# One command for an authorized local repeat. All compute uses the shared guard.
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"
O="$(dirname "$D")"
cd $EXPERIMENT_CHECKOUT
L=research/phase1/later
P=research/phase1/transfer
mode="${1:---focal}"
case "$mode" in
  --focal|--original|--heldout|--fresh|--all) ;;
  *) echo 'Use bash repeat.sh [--focal|--original|--heldout|--fresh|--all]' >&2; exit 2 ;;
esac
scratch="$(mktemp -d "$D/recheck.XXXXXX")"
mkdir "$scratch/data" "$scratch/replays" "$scratch/results"
echo "Temporary outputs in $scratch"
export LATER_LEDGER="${LATER_LEDGER:-$scratch/cpu.jsonl}"
function later_repeat_guarded() {
  local name="$1"
  shift
  bash "$D/run.sh" "repeat-$name" "$@"
}
function later_repeat_node() {
  local name="$1"
  shift
  later_repeat_guarded "$name" node --single-threaded "$L/run.mjs" "$@"
}
later_repeat_guarded freeze python3 -B "$D/freeze.py" check
if [ "$mode" = --all ]; then
  later_repeat_guarded tests node --single-threaded --import "$O/three.mjs" --test --test-isolation=none --test-concurrency=1 "$L/later.test.mjs" "$P/transfer.test.mjs" tests/body.test.ts tests/turf.test.ts tests/small-movement.test.ts
  later_repeat_guarded patch python3 -B "$D/package.py" --verify
fi
if [ "$mode" = --focal ] || [ "$mode" = --all ]; then
  later_repeat_node focal focal "$scratch/replays"
fi
for g in original heldout fresh; do
  if [ "$mode" != --all ] && [ "$mode" != "--$g" ]; then continue; fi
  later_repeat_node "$g-a" "$g" "$scratch/data" 0 3 "$O"
  later_repeat_node "$g-b" "$g" "$scratch/data" 3 6 "$O"
  later_repeat_node "$g-summary" summary "$scratch/data" "$g"
  if [ "$mode" = --all ]; then
    later_repeat_node "$g-witness" show "$scratch/data" "$g" "$scratch/replays"
    if [ "$g" != heldout ]; then
      later_repeat_node "$g-challenge" challenge "$scratch/data" "$g" "$scratch/results"
    fi
  fi
done
if [ "$mode" = --all ]; then
  later_repeat_node role role "$scratch/results"
fi
later_repeat_guarded compare python3 -B "$D/compare.py" "$scratch" "$mode"
if [ "$LATER_LEDGER" = "$scratch/cpu.jsonl" ]; then
  cat "$scratch/cpu.jsonl"
  rm "$scratch/cpu.jsonl"
fi
rmdir "$scratch/data" "$scratch/replays" "$scratch/results" "$scratch"
echo "PASS $mode"
