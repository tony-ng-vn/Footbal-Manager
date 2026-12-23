#!/bin/bash
set -euo pipefail
W=$(cat "$G/watch-path.txt")
[[ "$W" =~ ^artifacts/phase1/animation/watch-[A-Za-z0-9]{6}$ ]]
test -d "$W"
test ! -L "$W"
test "$(cd "$W" && pwd -P)" = "$(pwd -P)/$W"
test "$(readlink "$W/src")" = "$PWD/src"
patch="$D/watch/watch.patch"
adapter="$G/watch-adapter.patch"
screen=research/phase1/integration/screen.ts
copy=research/phase1/integration/stock-screen.ts
shasum -a 256 -c "$G/watch-setup.txt"
git apply --directory="$W" --reverse --check --whitespace=error-all "$adapter"
git apply --directory="$W" --reverse --whitespace=error-all "$adapter"
cmp "$W/$screen" "$W/$copy"
git apply --directory="$W" --check --reverse --whitespace=error-all "$patch"
git apply --directory="$W" --reverse --whitespace=error-all "$patch"
unlink "$W/$copy"
unlink "$W/src"
for dir in "$W/research/phase1/integration" "$W/research/phase1/watch" "$W/research/phase1" "$W/research" "$W"; do
  if test -d "$dir"; then rmdir "$dir"; fi
done
test ! -e "$W"
echo "Removed the test-only watch files in $W."
