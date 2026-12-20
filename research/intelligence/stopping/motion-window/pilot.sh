#!/usr/bin/env bash
# The 11v11 source is read at one reviewed revision without changing branches.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../../.."
source cloud/env.sh
set -u
lab=research/intelligence/stopping/motion-window
engine=8667a19e28fb907eed5966f78d9a73d415ee8819
pilot=0486d1e449535fefc6924b20330f8bbcfc3932c6
for ref in "$engine" "$pilot"; do
  if ! git cat-file -e "$ref^{commit}" 2>/dev/null; then
    echo "Missing study commit $ref. See $lab/protocol.md for the read-only fetch." >&2
    exit 1
  fi
done
mkdir -p artifacts
out=$(mktemp -d artifacts/motion-window.XXXXXXXX)
echo "Saving the pilot to $out"
src="$out/source"
mkdir -p "$src"
git archive "$engine" -- package.json src research/intelligence/outlet \
  research/small-match/{release,evaluation} | tar -xf - -C "$src"
# Reproduce the original three estimates even after adding a fourth.
git archive "$pilot" -- "$lab" research/intelligence/stopping/last-seen/sight.ts | tar -xf - -C "$src"
nice -n 10 node --single-threaded --test --test-concurrency=1 "$src/$lab"/*.test.ts
nice -n 10 node --single-threaded "$src/$lab/pilot.ts" > "$out/observations.jsonl"
rows=$(wc -l < "$out/observations.jsonl")
if [ "$rows" -ne 8 ]; then
  echo "Expected eight opening records. Check the Node version and pilot output." >&2
  exit 1
fi
