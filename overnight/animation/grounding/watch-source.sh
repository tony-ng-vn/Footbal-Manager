#!/bin/bash
set -euo pipefail
patch="$D/watch/watch.patch"
expected=652e701f2a6922cc0457d1ac800e6b11d3c6c68b14c58df4de38a34cb802d4b2
test "$(shasum -a 256 "$patch" | cut -d " " -f1)" = "$expected"
test "$(grep -c '^diff --git' "$patch")" = 17
git apply --check --whitespace=error-all "$patch"
mkdir -p artifacts/phase1/animation
W=$(mktemp -d artifacts/phase1/animation/watch-XXXXXX)
echo "$W" > "$G/watch-path.txt"
git apply --directory="$W" --whitespace=error-all "$patch"
git apply --directory="$W" --reverse --check --whitespace=error-all "$patch"
ln -s "$PWD/src" "$W/src"
original=research/phase1/integration/screen.ts
cp "$W/$original" "$W/research/phase1/integration/stock-screen.ts"
test -f "$G/watch-adapter.patch"
git apply --directory="$W" --check --whitespace=error-all "$G/watch-adapter.patch"
git apply --directory="$W" --whitespace=error-all "$G/watch-adapter.patch"
git apply --reverse --directory="$W" --check --whitespace=error-all "$G/watch-adapter.patch"
shasum -a 256 "$patch" "$G/watch-adapter.patch" "$W"/research/phase1/integration/{stock-screen,screen}.ts
