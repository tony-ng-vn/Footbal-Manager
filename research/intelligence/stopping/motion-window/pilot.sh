#!/usr/bin/env bash
# The 11v11 source is read at one reviewed revision without changing branches.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../../.."
source cloud/env.sh
set -u
lab=research/intelligence/stopping/motion-window
engine=8667a19e28fb907eed5966f78d9a73d415ee8819
if ! git cat-file -e "$engine^{commit}" 2>/dev/null; then
  echo "Missing study commit $engine. See $lab/protocol.md for the read-only fetch." >&2
  exit 1
fi
mkdir -p artifacts
out=$(mktemp -d artifacts/motion-window.XXXXXXXX)
echo "Saving the pilot to $out"
src="$out/source"
mkdir -p "$src/$lab" "$src/$lab/../last-seen"
git archive "$engine" -- package.json src research/intelligence/outlet \
  research/small-match/{release,evaluation} | tar -xf - -C "$src"
sight="$lab/../last-seen/sight.ts"
test "$(git hash-object "$sight")" = 7c7131dc0d4efc81099a2ed24299285d7312d88b
cp "$sight" "$src/$sight"
cp "$lab"/*.ts "$src/$lab/"
nice -n 10 node --single-threaded --test --test-concurrency=1 "$src/$lab"/*.test.ts
nice -n 10 node --single-threaded "$src/$lab/pilot.ts" > "$out/observations.jsonl"
rows=$(wc -l < "$out/observations.jsonl")
if [ "$rows" -ne 8 ]; then
  echo "Expected eight opening records. Check the Node version and pilot output." >&2
  exit 1
fi
