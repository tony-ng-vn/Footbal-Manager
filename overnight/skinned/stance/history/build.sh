set -eu
sourceFile="$S/inputs/traces.json.gz"
shasum -a 256 -c "$S/freeze.sha256"
node --single-threaded "$A/pack.mjs" "$sourceFile" "$S/Support study.html"
node --single-threaded "$A/verify.mjs" "$S/Support study.html" "$sourceFile" "$S"
