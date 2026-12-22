set -eu
bash "$S/coordination.sh"
node --single-threaded "$B/timeline.mjs" "$S/inputs/traces.json.gz" "$P/timeline.json" "$P/repeat.json"
node --single-threaded "$B/frustum.mjs" "$S/inputs/traces.json.gz" "$P/frustum-final.json"
