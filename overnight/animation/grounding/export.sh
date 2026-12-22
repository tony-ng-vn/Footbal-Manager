#!/bin/bash
set -euo pipefail
base=fa0d8af952a83b95c6d4e3617247448be6d6aa90
test "$(git rev-parse HEAD)" = "$base"
test "$PWD" = "$(git rev-parse --show-toplevel)"
root="$PWD"
tracked=(src/body/{animation,contacts,match}.ts src/eleven/recording.ts)
added=(src/body/preparation.ts tests/eleven-preparation.test.ts "$R"/{README.md,geometry.mjs,instants.mjs,lab.mjs,passages.mjs,playback.mjs,rig.mjs,screen.mjs})
all=("${tracked[@]}" "${added[@]}")
tmp=$(mktemp -d "$G/verify.XXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
work="$tmp/files"
patch="$tmp/animation.patch"
watch="$D/watch/watch.patch"
adapter="$G/watch-adapter.patch"
W=$(cat "$G/watch-path.txt")
screen=research/phase1/integration/screen.ts
cmp "$G/inherited.patch" "$D/animation/animation.patch"
shasum -a 256 -c "$G/freeze.sha256"
head -n 7 "$G/identity.txt" | shasum -a 256 -c -
git diff --check "$base" -- "${tracked[@]}"
git diff --no-ext-diff --binary "$base" -- "${tracked[@]}" > "$patch"
for path in "${added[@]}"; do
  git diff --no-index --no-ext-diff --binary -- /dev/null "$path" >> "$patch" || test "$?" = 1
done
test "$(grep -c '^diff --git' "$patch")" = "${#all[@]}"
if grep -nE '/Users/|/private/tmp/|/Downloads/|^diff --git a/research/phase1/(integration|watch)/' "$patch"; then exit 1; fi
git apply --reverse --check --whitespace=error-all "$patch"
# A temporary index is only read for checking the pristine base.
GIT_INDEX_FILE="$tmp/index" git read-tree "$base"
GIT_INDEX_FILE="$tmp/index" git apply --cached --check --whitespace=error-all "$patch"
printf '%s\n' "Pristine index and reverse checks passed at $base."
mkdir -p "$work"
for path in "${tracked[@]}"; do
  mkdir -p "$work/$(dirname "$path")"
  git show "$base:$path" > "$work/$path"
done
(
  cd "$work"
  git apply --no-index --whitespace=error-all "$patch"
  for path in "${all[@]}"; do cmp "$path" "$root/$path"; done
  echo "All ${#all[@]} candidate files reproduced byte for byte."
  git apply --no-index --whitespace=error-all "$watch"
  if test -e "$root/$W/research/phase1/integration/stock-screen.ts"; then
    cmp "$screen" "$root/$W/research/phase1/integration/stock-screen.ts"
  fi
  git apply --no-index --whitespace=error-all "$adapter"
  if test -e "$root/$W/$screen"; then cmp "$screen" "$root/$W/$screen"; fi
  for path in "${all[@]}"; do cmp "$path" "$root/$path"; done
  echo "Separate 17-file watch and optional adapter applied in order without changing the candidate."
  git apply --no-index --reverse --whitespace=error-all "$adapter"
  git apply --no-index --reverse --whitespace=error-all "$watch"
  git apply --no-index --reverse --whitespace=error-all "$patch"
)
git apply --numstat "$patch"
mv "$patch" "$G/animation.patch"
shasum -a 256 "$G/animation.patch" "$watch" "$adapter"
wc -c "$G/animation.patch"
