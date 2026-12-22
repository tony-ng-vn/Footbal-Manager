#!/bin/bash
set -euo pipefail
tmp=$(mktemp -d "$O/rebuild.XXXXXXXX")
trap 'rm -f "$tmp/inspection.html" "$tmp/Right.csv" "$tmp/Left.csv" "$tmp/traces.json.gz" "$tmp/lab.html"; rmdir "$tmp"' EXIT
shasum -a 256 -c "$F/frozen.sha256"
# Regenerate only the original reference, wide, otherLane, inside, far and near deliveries.
node --single-threaded research/phase1/feet/export.mjs "$tmp"
for name in inspection.html Right.csv Left.csv traces.json.gz; do
  cmp "$F/$name" "$tmp/$name"
  printf '%s matches the frozen file.\n' "$name"
done
export FEET="$tmp"
node --single-threaded --test --test-isolation=none --test-concurrency=1 "$L"/*.test.mjs research/phase1/feet/export.test.mjs
node "$L/pack.mjs" "$tmp/traces.json.gz" "$tmp/lab.html"
cmp "$O/Two-foot lab.html" "$tmp/lab.html"
echo 'The regenerated export rebuilt identical standalone HTML.'
shasum -a 256 "$tmp/lab.html" "$O/Two-foot lab.html"
