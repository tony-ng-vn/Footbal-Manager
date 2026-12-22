# Use a short admission for independent checks if not enough time remains
# to finish the nominated case. This chooses one job and never retries.
set -eu
span=$(( 30 - $(date +%s) + MESH_STARTED ))
echo "Time available after guard $span"
if (( span >= $1 )); then
  echo "Measuring $2"
  bash "$M/verify-challenge.sh" "$2"
elif (( span >= 10 )) && [ "${3:-}" = stock ]; then
  echo "Running separate stock replay"
  bash "$M/replay-body.sh" stock
elif (( span >= 3 )) && [ "${4:-}" = source ]; then
  echo "Rechecking the source and archived inputs"
  bash "$M/recheck-source.sh"
else
  echo "Deferred. Too little time for the nominated checks."
  exit 75
fi
