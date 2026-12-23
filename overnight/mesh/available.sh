set -eu
span=$(( 30 - $(date +%s) + MESH_STARTED ))
echo "Time available after guard $span"
if (( span >= $1 )); then
  echo "Measuring $2"
  bash "$M/verify-challenge.sh" "$2"
elif (( span >= 10 )) && [ "${3:-}" = stock ]; then
  echo "Running separate stock replay"
  bash "$M/replay-body.sh" stock
elif (( span >= 2 )) && ! [ -f "$M/original-validation.json" ]; then
  echo "Cross-checking the original comparison"
  python3 "$M/validate.py"
else
  echo "Deferred. Too little time for the nominated checks."
  exit 75
fi
