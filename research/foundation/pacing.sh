#!/bin/bash
set -eu
dir="$PWD/artifacts/foundation"
mkdir -p "$dir"
tmp=$(mktemp -d "$dir/broadcast.XXXXXX")
git archive fa0d8af9 | tar -x -C "$tmp"
ln -s "$PWD/node_modules" "$tmp/node_modules"
(cd "$tmp" && node tools/bench-eleven.mjs --seed=83167) > "$dir/base-broadcast.json"
node tools/bench-eleven.mjs --seed=83167 > "$dir/final-broadcast.json"
