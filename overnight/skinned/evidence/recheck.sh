set -euo pipefail
if (( $(date +%s) - START > 5 )); then echo "Shared slot wait consumed the safety reserve. No browser opened." >&2; exit 2; fi
export LAB_CPU_SECONDS=15
export GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
test -x "$GAME_CHROMIUM"
exec node --single-threaded "$L/capture.mjs" "$F/traces.json.gz" "$O/Two-foot lab.html" "$O/corrected"
