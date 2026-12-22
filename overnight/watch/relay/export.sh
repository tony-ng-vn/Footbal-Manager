#!/bin/bash
# Run from the reviewed checkout inside the low-load wrapper. Never stage files.
set -euo pipefail
root=$(cd "$(dirname "$0")" && pwd)
watch=$(dirname "$root")
lab=research/phase1/relay
base=fa0d8af952a83b95c6d4e3617247448be6d6aa90
test "$(git rev-parse HEAD)" = "$base"
git diff --quiet "$base" -- src public assets package.json package-lock.json
(cd "$watch" && shasum -a 256 -c SHA256SUMS)
test "$(shasum -a 256 "$watch/watch.patch" | cut -d' ' -f1)" = 652e701f2a6922cc0457d1ac800e6b11d3c6c68b14c58df4de38a34cb802d4b2
tmp=$(mktemp -d "$root/check.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
inc="$tmp/relay-after-watch.patch"
full="$tmp/relay.patch"
files=("$lab"/{README.md,app.ts,archive.mjs,capture.mjs,check.mjs,decode.m,decode.sh,index.html,inputs.mjs,lens.ts,pack.mjs,project.mjs,recount.mjs,recover.mjs,relay.css,replay.ts,verify.mjs})
test "$(find "$lab" -type f | wc -l | tr -d ' ')" = "${#files[@]}"
for file in "${files[@]}"; do
  test -f "$file" && test ! -L "$file"
  git -c color.ui=never diff --no-index --no-ext-diff --no-textconv --src-prefix=a/ --dst-prefix=b/ -- /dev/null "$file" >"$tmp/one" || test "$?" = 1
  sed '/^index /d' "$tmp/one" >> "$inc"
done
cat "$watch/watch.patch" "$inc" > "$full"
if LC_ALL=C grep -En 'GIT binary patch|new file mode 120000|/Users/|/private/tmp/|/home/|\.entire/|[[:space:]]+$|[^ -~]' "$full"; then exit 1; fi
GIT_INDEX_FILE="$tmp/index" git read-tree "$base"
GIT_INDEX_FILE="$tmp/index" git apply --check --cached --whitespace=error-all "$full"
git apply --check --reverse --whitespace=error-all "$full"
git apply --check --reverse --whitespace=error-all "$inc"
mkdir "$tmp/whole" "$tmp/parts"
git archive --output="$tmp/base.tar" "$base" src package.json public/motion/actions.bin research/contact/surface.ts
tar -xf "$tmp/base.tar" -C "$tmp/whole"
apply_new_files() {
  git apply --no-index --check --whitespace=error-all "$1"
  git apply --no-index --whitespace=error-all "$1"
}
(cd "$tmp/whole" && apply_new_files "$full")
(cd "$tmp/parts" && apply_new_files "$watch/watch.patch" && apply_new_files "$inc")
count=0
while read -r file; do
  cmp "$file" "$tmp/whole/$file"
  cmp "$file" "$tmp/parts/$file"
  count=$((count+1))
done < <(sed -n 's/+++ b\///p' "$full")
test "$count" = $((17+${#files[@]}))
echo "Strict application and all $count source files match across full and incremental paths."
ln -s "$PWD/node_modules" "$tmp/whole/node_modules"
(cd "$tmp/whole" &&
  node "$lab/pack.mjs" "$root/replay.json.gz" "$tmp/First time.html" &&
  cmp "$tmp/First time.html" "$root/First time.html" &&
  node "$lab/check.mjs" "$tmp/First time.html" > "$tmp/map.json" &&
  cmp "$tmp/map.json" "$root/decoded-map.json")
echo "Patched base rebuilt identical HTML and decoded map."
if test "${1:-}" = repeat; then
  /opt/homebrew/bin/node --single-threaded --v8-pool-size=1 "$tmp/whole/$lab/recover.mjs" "$A" "$tmp/repeat.json.gz" > "$tmp/repeat.log"
  cmp "$tmp/repeat.json.gz" "$root/replay.json.gz"
  cmp "$tmp/repeat.log" "$root/recover.log"
  node "$tmp/whole/$lab/verify.mjs" "$tmp/repeat.json.gz" "$A" > "$tmp/repeat-rig.json"
  cmp "$tmp/repeat-rig.json" "$root/surfaces.json"
  echo "Recovered both tapes again from the archived files. Replay bytes, writer checks and skinned measurements match."
fi
for name in relay.patch relay-after-watch.patch; do
  if test -f "$root/$name"; then cmp "$root/$name" "$tmp/$name"; else mv "$tmp/$name" "$root/$name"; fi
done
(cd "$root" && wc -c relay.patch relay-after-watch.patch && shasum -a 256 relay.patch relay-after-watch.patch)
