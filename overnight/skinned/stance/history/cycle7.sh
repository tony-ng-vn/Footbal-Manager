set -eu
node --single-threaded "$A/threshold.mjs" "$F/traces.json.gz" original keys markers markerKeys
node --single-threaded "$A/challenge.mjs" "$F/traces.json.gz" markerKeys "$S/inverse-keys.json"
