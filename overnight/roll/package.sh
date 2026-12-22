#!/bin/bash
set -eu
o=$(cd "$(dirname "$0")" && pwd)
base=fa0d8af952a83b95c6d4e3617247448be6d6aa90
test "$(git rev-parse HEAD)" = "$base"
git diff --quiet --cached "$base"
git diff --check "$base"
git diff --full-index --binary "$base" -- src/small-match/perception/sight.ts tests/full-player.test.ts | cmp - "$o/roll.patch"
shasum -a 256 -c "$o/frozen.sha256"
head -3 "$o/challenge.sha256" | shasum -a 256 -c -
test "$(shasum -a 256 "$o/roll.patch" | cut -d ' ' -f 1)" = 9111c6728f7b9914eb265322edfbe5959cfab133f6cbd3353b18df71fca4a2f7
for path in research/phase1/roll/README.md research/phase1/roll/*.mjs; do
  git diff --no-index --binary --full-index /dev/null "$path" || test "$?" = 1
done > "$o/research.patch"
cat "$o/roll.patch" "$o/research.patch" > "$o/full.patch"
for p in roll research full; do
  echo "$p"
  git apply --cached --check --whitespace=error "$o/$p.patch"
  git apply --reverse --check --whitespace=error "$o/$p.patch"
  git apply --stat "$o/$p.patch"
done
if grep -E '^diff --git .*src/eleven|/Users/|/private/|\.entire/' "$o/full.patch"; then exit 1; fi
git diff --quiet --cached "$base"
head -1 "$o/fresh/base-0.jsonl" | cmp - "$o/repeat.jsonl"
(cd "$o" && shasum -a 256 roll.patch research.patch full.patch > patches.sha256 && cat patches.sha256)
date -u
