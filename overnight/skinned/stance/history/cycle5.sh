set -eu
node --single-threaded "$A/keys-check.mjs" "$F/traces.json.gz"
node --single-threaded "$A/switches.mjs" "$F/traces.json.gz" "$S/keys-switches.json" keys
node --single-threaded "$A/challenge.mjs" "$F/traces.json.gz" keys "$S/keys.json"
