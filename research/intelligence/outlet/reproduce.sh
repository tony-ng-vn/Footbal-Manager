#!/usr/bin/env bash
# Only the simulation source runs. The recorded minute stays compressed data.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
source cloud/env.sh
set -u
lab=research/intelligence/outlet
engine=7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e
sample=95fe0836eb9194ff941a1879139892b937703212
for ref in "$engine" "$sample"; do
  if ! git cat-file -e "$ref^{commit}" 2>/dev/null; then
    echo "Missing study commit $ref. See $lab/README.md for the read-only fetch." >&2
    exit 1
  fi
done
mkdir -p artifacts
out=$(mktemp -d artifacts/outlet.XXXXXXXX)
echo "Saving the independent replay to $out"
src="$out/source"
mkdir -p "$src/$lab"
git archive "$engine" -- package.json src research/contact/drills.ts \
  research/small-match/evaluation research/small-match/release | tar -xf - -C "$src"
cp "$lab"/*.ts "$src/$lab/"
git show "$sample:minute.json.gz" > "$out/minute.json.gz"
node --test --test-concurrency=1 "$src/$lab"/*.test.ts
nice -n 10 node --single-threaded "$src/$lab/record.ts" "$out/minute.json.gz" > "$out/proof.json"
nice -n 10 node --single-threaded "$src/$lab/openings.ts" "$src" > "$out/openings.json"
nice -n 10 node --single-threaded "$src/$lab/controlled.ts" "$src" > "$out/controlled.json"
(cd "$out" && shasum -a 256 -c -) < "$lab/sha256.txt"
