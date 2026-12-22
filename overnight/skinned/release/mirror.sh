set -eu
cmp "$P/rounds/lens-locked.mjs" "$B/lens.mjs"
shasum -a 256 "$B/lens.mjs"
node --single-threaded "$B/angles.mjs" "$S/inputs/traces.json.gz" "$P/mirror.json" Left
node --single-threaded "$B/plant-check.mjs" "$S/inputs/traces.json.gz" "$P/plant-mirror.json" Left
