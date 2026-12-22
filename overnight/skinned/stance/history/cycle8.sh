set -eu
node --single-threaded "$A/parity.mjs" "$F/traces.json.gz"
node --single-threaded "$A/threshold.mjs" "$F/traces.json.gz" original keys stride
node --single-threaded "$A/switches.mjs" "$F/traces.json.gz" "$S/stride-switches.json" stride
node --single-threaded "$A/trial.mjs" "$F/traces.json.gz" stride "$S/stride.json"
node --single-threaded "$A/challenge.mjs" "$F/traces.json.gz" stride "$S/stride-challenge.json"
