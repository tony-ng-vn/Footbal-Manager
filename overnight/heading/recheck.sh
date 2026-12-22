#!/bin/bash
# A single admitted check reruns one artifact, always under a fresh Node process.
set -euo pipefail
expected=$1
shift
dest=$(mktemp -d "$HEADING_DIR/check.XXXXXXXX")
trap 'test ! -e "$dest/repeat.json" || unlink "$dest/repeat.json"; rmdir "$dest"' EXIT
"$NODE_BIN" --single-threaded "research/phase1/heading/$1.mjs" "${@:2}" "$dest/repeat.json" > /dev/null
shasum -a 256 "$HEADING_DIR/$expected.json" "$dest/repeat.json"
if ! cmp -s "$HEADING_DIR/$expected.json" "$dest/repeat.json"; then
  diff -u "$HEADING_DIR/$expected.json" "$dest/repeat.json" | head -75 || true
  cp -n "$dest/repeat.json" "$HEADING_DIR/$expected-mismatch.json"
  exit 1
fi
echo "identical $expected"
