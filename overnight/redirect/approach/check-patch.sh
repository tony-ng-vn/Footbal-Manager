#!/bin/bash
# The old patch and both sets of sources are inputs only.
set -euo pipefail
: "${O:?}" "${P:?}" "${A:?}" "${R:?}"
base=fa0d8af952a83b95c6d4e3617247448be6d6aa90
test "$(git rev-parse HEAD)" = "$base"
printf "Reviewed base %s\n" "$base"
git branch --show-current
git diff --quiet
git diff --cached --quiet
tail -4 "$O/preflight.txt" | shasum -a 256 -c -
shasum -a 256 -c "$O/frozen.sha256"
shasum -a 256 -c "$P/freeze.sha256"
if [ ! -f "$O/increment.patch" ]; then
  for file in "$A"/*; do
    test -f "$file"
    git diff --binary --no-color --no-ext-diff --no-index -- /dev/null "$file" || test "$?" -eq 1
  done > "$O/increment.patch"
fi
if [ ! -f "$O/full.patch" ]; then
  cat "$P/redirect.patch" "$O/increment.patch" > "$O/full.patch"
fi
cat "$P/redirect.patch" "$O/increment.patch" | cmp "$O/full.patch" -
for patch in "$O/full.patch" "$O/increment.patch"; do
  git apply --check --reverse --whitespace=error-all "$patch"
  if grep -nE '(/Users/|/private/|^\+[^+]*[[:blank:]]+$)' "$patch"; then exit 1; fi
done
scratch="$(mktemp -d "$O/patch-index.XXXXXX")"
trap 'rm -rf -- "$scratch"' EXIT
mkdir -p "$scratch/objects"
common="$(git rev-parse --git-common-dir)"
export GIT_ALTERNATE_OBJECT_DIRECTORIES="$(cd "$common/objects" && pwd -P)"
export GIT_OBJECT_DIRECTORY="$scratch/objects" GIT_INDEX_FILE="$scratch/index"
git read-tree "$base"
git apply --cached --check --whitespace=error-all "$O/full.patch"
git apply --cached --whitespace=error-all "$O/full.patch"
full="$(git write-tree)"
git diff --cached --check "$base"
git diff --cached --name-only "$base" > "$scratch/files"
while IFS= read -r file; do
  case "$file" in "$R"/*) ;; *) exit 1 ;; esac
  git show ":$file" | cmp - "$file"
done < "$scratch/files"
find "$R" -type f | LC_ALL=C sort > "$scratch/all"
cmp "$scratch/all" "$scratch/files"
git apply --cached --reverse --whitespace=error-all "$O/full.patch"
test "$(git write-tree)" = "$(git rev-parse "$base^{tree}")"
git apply --cached --whitespace=error-all "$P/redirect.patch"
original="$(git write-tree)"
git apply --cached --whitespace=error-all "$O/increment.patch"
test "$full" = "$(git write-tree)"
git apply --cached --reverse --whitespace=error-all "$O/increment.patch"
test "$original" = "$(git write-tree)"
echo "Forward, reverse, file and split tree equality passed."
echo "Original plus increment and full tree $full"
echo "Original experiment tree $original"
git apply --stat "$O/increment.patch"
shasum -a 256 "$O/full.patch" "$O/increment.patch"
