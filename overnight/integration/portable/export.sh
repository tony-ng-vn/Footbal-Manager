#!/bin/bash
# Run at the root of the original checkout. Use a disposable index for the
# baseline and never stage the user's changes. Only the lab files are eligible.
set -euo pipefail
base=fa0d8af952a83b95c6d4e3617247448be6d6aa90
test "$(git rev-parse HEAD)" = "$base"
here=$(cd "$(dirname "$0")" && pwd)
temp=$(mktemp -d "$here/patch check.XXXXXX")
trap 'rm -rf "$temp"' EXIT
patch="$temp/integration.patch"
files=(player.html research/phase1/integration/{browser.mjs,compare.ts,comparison.ts,lab.css,lab.test.ts,lab.ts,map.ts,passage.ts,recording.ts,screen.ts})
for item in "${files[@]}"; do
  test -f "$item" && test ! -L "$item" || exit 1
  git -c color.ui=never diff --no-ext-diff --no-textconv --no-index --src-prefix=a/ --dst-prefix=b/ -- /dev/null "$item" > "$temp/file.diff" || test "$?" = 1
  sed '/^index /d' "$temp/file.diff" >> "$patch"
done
if LC_ALL=C grep -E 'GIT binary patch|new file mode 120000|/Users/|/private/tmp/|/home/|node_modules/|\.entire/|[[:space:]]+$' "$patch"; then exit 1; fi
GIT_INDEX_FILE="$temp/index" git read-tree "$base"
GIT_INDEX_FILE="$temp/index" git apply --check --cached --whitespace=error-all "$patch"
git apply --check --reverse "$patch"
mkdir "$temp/export"
if test "${1:-}" = test; then
  git archive "$base" package.json src public/motion/actions.bin > "$temp/src.tar"
  tar -xf "$temp/src.tar" -C "$temp/export"
  ln -s "$PWD/node_modules" "$temp/export/node_modules"
fi
(cd "$temp/export" && git apply --no-index --whitespace=error-all "$patch")
for item in "${files[@]}"; do cmp "$item" "$temp/export/$item"; done
echo "${#files[@]} verified files"
if test "${1:-}" = test; then
  (cd "$temp/export" && node --test --test-concurrency=1 --test-reporter=spec research/phase1/integration/lab.test.ts)
fi
if test "${1:-}" = check; then
  cmp "$patch" "$here/integration.patch"
else
  mv "$patch" "$here/integration.patch"
fi
wc -c "$here/integration.patch"
shasum -a 256 "$here/integration.patch"
