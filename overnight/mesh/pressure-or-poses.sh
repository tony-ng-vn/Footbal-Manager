set -eu
span=$(( 30 - $(date +%s) + MESH_STARTED ))
echo "Time available after guard $span"
if (( span >= 15 )); then
  echo "Measuring pressure"
  bash "$M/verify-challenge.sh" pressure
elif (( span >= 4 )) && [ ! -f "$M/plans-diagnostic.json" ]; then
  echo "Independent pose diagnostic on plans"
  bash "$M/diagnostic.sh" plans
elif (( span >= 2 )) && [ ! -f "$M/original-validation.json" ]; then
  python3 "$M/validate.py"
else
  echo "Deferred. Too little time for the nominated checks."
  exit 75
fi
