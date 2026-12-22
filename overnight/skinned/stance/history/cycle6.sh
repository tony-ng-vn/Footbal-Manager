set -eu
node --single-threaded "$A/switches.mjs" "$F/traces.json.gz" "$S/markers-switches.json" markers
node --single-threaded "$A/challenge.mjs" "$F/traces.json.gz" markers "$S/markers.json"
node --single-threaded "$A/trial.mjs" "$F/traces.json.gz" markers "$S/markers-motion.json"
