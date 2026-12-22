#!/bin/bash
# After the training rounds, in the registered order, one simulation process
# at a time. Every step writes one file and is skipped when that file exists,
# so an interrupted run picks up where it stopped.
#
#   bash research/rl/experiments/07-finishing-vs-keeper/finish.sh freeze   # score checkpoints, freeze, validate
#   bash research/rl/experiments/07-finishing-vs-keeper/finish.sh final    # final starts once, ladder, clips, transfer, results
#
# Run from the repository root. The frozen weights are committed between the two.
set -u
exp=research/rl/experiments/07-finishing-vs-keeper
py=${PY:-research/intelligence/.venv/bin/python}
# In a git worktree the virtual environment is in the main checkout.
[ -x "$py" ] || py="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")/research/intelligence/.venv/bin/python"
lab=$exp/lab.py
LEGAL_RUNS=${LEGAL_RUNS:-legal-r1,legal-r2,legal-r3}
UNLIMITED_RUNS=${UNLIMITED_RUNS:-unlimited,unlimited-r2,unlimited-r3}
export OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 RL_WORKERS=1

step() {  # step <file it writes> <command...>
  local out=$1; shift
  if [ -s "$exp/$out" ]; then echo "[skip] $out"; return 0; fi
  echo "[run ] $out  $(date '+%H:%M:%S')"
  "$@" > /dev/null || { echo "[fail] $out"; exit 1; }
}

main='{"ordinary":{"limit":true},"legal":{"weights":"weights/final-legal.json","limit":true},"unlimited":{"weights":"weights/final-unlimited.json","limit":false}}'
all='{"ordinary":{"limit":true},"legal":{"weights":"weights/final-legal.json","limit":true},"unlimited":{"weights":"weights/final-unlimited.json","limit":false},"ordinary-unlimited":{"limit":false},"unlimited-on-legal-leg":{"weights":"weights/final-unlimited.json","limit":true}}'
held=keeper-on-line,keeper-far-out,defender-close

case "${1:-}" in
freeze)
  # All 1,000 registered selection chances for every checkpoint of both arms. Resumable inside.
  "$py" $lab select --legal-runs "$LEGAL_RUNS" --unlimited-runs "$UNLIMITED_RUNS" --count 1000 || { echo "[fail] select"; exit 1; }
  step weights/frozen.json "$py" $lab freeze --legal-runs "$LEGAL_RUNS" --unlimited-runs "$UNLIMITED_RUNS"
  step logs/validation-frozen.json "$py" $lab evaluate --arms "$main" --pairs "legal>ordinary,unlimited>legal" --split validation --count 2000 \
    --conditions familiar,$held --label frozen --list 8 --out logs/validation-frozen.json
  ;;
final)
  [ -s $exp/weights/frozen.json ] || { echo "freeze first"; exit 1; }
  { git ls-files --error-unmatch $exp/weights/frozen.json $exp/weights/final-legal.json $exp/weights/final-unlimited.json > /dev/null 2>&1 \
    && git diff --quiet HEAD -- $exp/weights/frozen.json $exp/weights/final-legal.json $exp/weights/final-unlimited.json $exp/REPORT.md; } \
    || { echo "commit the frozen weights and the report before the final score"; exit 1; }
  # The registered final starts, 770,000,000 to 770,003,999, scored once.
  step logs/final-familiar.json "$py" $lab evaluate --arms "$all" --split final --count 4000 --conditions familiar --label familiar --list 8 \
    --out logs/final-familiar.json \
    --pairs "legal>ordinary,unlimited>legal,unlimited>ordinary-unlimited,legal>ordinary-unlimited,unlimited-on-legal-leg>ordinary,legal>unlimited-on-legal-leg,ordinary>ordinary-unlimited"
  step logs/final-heldout.json "$py" $lab evaluate --arms "$main" --split final --count 4000 --conditions $held --label held-out --list 8 \
    --out logs/final-heldout.json --pairs "legal>ordinary,unlimited>legal"
  step ladder.json "$py" $lab ladder
  step media.json "$py" $lab media --legal weights/final-legal.json --unlimited weights/final-unlimited.json --count 600
  # Whole 3v3 minutes on openings 770,100,000 to 770,100,999, which the drill never uses.
  step logs/transfer.json nice -n 10 node --no-warnings $exp/transfer.ts --weights $exp/weights/final-legal.json --limit 1 \
    --count "${TRANSFER:-1000}" --offset 100000 --out $exp/logs/transfer.json
  # What the forwards do differently at the shot, on demo chances. Then results.json from everything above.
  step logs/look.json nice -n 10 node --no-warnings $exp/look.ts --count 600 --out $exp/logs/look.json
  "$py" $lab results > /dev/null || { echo "[fail] results"; exit 1; }
  ;;
*) echo "usage: finish.sh freeze | final"; exit 2 ;;
esac
echo "[done] ${1:-}  $(date '+%H:%M:%S')"
