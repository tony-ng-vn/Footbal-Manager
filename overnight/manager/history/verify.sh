set -eu
mkdir -p "$O/checks"
# Keep each group small and preserve the failed log on any assertion.
stage=$1
if [ "$stage" = "pre" ]; then
  python3 -B "$O/append.py" round16.json
  bash "$O/rebuild.sh" candidate
  for mode in pilot alternate; do
    node --single-threaded "$M/check.mjs" "$R" "$mode" "$O/checks/$mode.json"
    echo "$mode passed"
  done
elif [ "$stage" = "frozen" ]; then
  shasum -a 256 -c "$O/frozen.sha256"
  node --single-threaded "$M/check.mjs" "$R" withheld "$O/checks/withheld.json"
  echo "withheld passed"
else
  exit 1
fi
