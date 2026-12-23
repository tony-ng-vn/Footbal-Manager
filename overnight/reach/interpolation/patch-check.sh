#!/bin/bash
set -euo pipefail
out="$(cd "$(dirname "$0")" && pwd)"
initial=fa0d8af952a83b95c6d4e3617247448be6d6aa90
test "$(git rev-parse HEAD)" = "$initial"
files=(src/small-match/perception/reach.ts src/eleven/match.ts src/eleven/offers.ts)
shared=src/small-match/player.ts
extra=(tests/pass-reach.test.ts research/phase1/reach/README.md research/phase1/reach/{contact,cost,deliveries,prefix}.ts)
git diff --check "$initial" -- "${files[@]}" "$shared"
git diff --no-ext-diff --binary "$initial" -- "${files[@]}" > "$out/core-and-tests.patch"
for f in "${extra[@]}"; do
  git diff --no-index --binary -- /dev/null "$f" >> "$out/core-and-tests.patch" || test $? = 1
done
git diff --no-ext-diff --binary "$initial" -- "$shared" > "$out/player-guard.patch"
cat "$out/core-and-tests.patch" "$out/player-guard.patch" > "$out/reach.patch"
if grep -nE '/Users/|^\+.*[^ -~]' "$out/reach.patch"; then exit 7; fi
git apply --stat "$out/reach.patch"
check="$(mktemp -d "$out/patch-check.XXXXXX")"
git archive "$initial" src package.json research/contact/drills.ts research/intelligence/stopping/release-time/{power,timing}.ts research/small-match/evaluation/events.ts | tar -x -C "$check"
git -C "$check" apply --whitespace=error --check "$out/reach.patch"
git -C "$check" apply --whitespace=error "$out/reach.patch"
for path in "${files[@]}" "$shared" "${extra[@]}"; do
  cmp "$path" "$check/$path"
done
git -C "$check" apply --reverse --check "$out/player-guard.patch"
git -C "$check" apply --reverse --check "$out/core-and-tests.patch"
shasum -a 256 -c "$out/frozen.sha256"
echo "Full and split patch checks passed. Source files match the checkout."
printf '%s\n' "$check" > "$out/checked-path.txt"
shasum -a 256 "$out/reach.patch"
