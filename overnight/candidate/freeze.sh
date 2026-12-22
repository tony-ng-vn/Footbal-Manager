#!/bin/bash
set -eu
test ! -e "$C/frozen.sha256"
echo "$(date -u) before 9869000"
shasum -a 256 "$L"/* > "$C/frozen.sha256"
node --single-threaded "$L/bounds.mjs" > "$C/lens2.json"
node --single-threaded "$L/pack.mjs" "$C/Player Lab.html" "$C/development.json" > "$C/pack.log"
cat "$C/pack.log"
shasum -a 256 "$C/Player Lab.html"
