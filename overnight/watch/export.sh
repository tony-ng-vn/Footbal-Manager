#!/bin/bash
# From the assigned checkout. Create a strict additions-only patch without staging.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
base=fa0d8af952a83b95c6d4e3617247448be6d6aa90
test "$(git rev-parse HEAD)" = "$base"
git diff --quiet "$base" -- src public assets package.json package-lock.json
tmp=$(mktemp -d "$here/source check.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
patch="$tmp/watch.patch"
files=(player.html research/phase1/integration/{browser.mjs,compare.ts,comparison.ts,lab.css,lab.test.ts,lab.ts,map.ts,passage.ts,recording.ts,screen.ts} research/phase1/watch/{README.md,film.mjs,hardware.mjs,pack.mjs,smoke.mjs,verify.mjs})
for file in "${files[@]}"; do
  test -f "$file" && test ! -L "$file"
  git -c color.ui=never diff --no-index --no-ext-diff --no-textconv --src-prefix=a/ --dst-prefix=b/ -- /dev/null "$file" > "$tmp/file.diff" || test "$?" = 1
  sed '/^index /d' "$tmp/file.diff" >> "$patch"
done
if LC_ALL=C grep -En 'GIT binary patch|new file mode 120000|/Users/|/private/tmp/|/home/|node_modules/|\.entire/|[[:space:]]+$|[^ -~]' "$patch"; then exit 1; fi
GIT_INDEX_FILE="$tmp/index" git read-tree "$base"
GIT_INDEX_FILE="$tmp/index" git apply --check --cached --whitespace=error-all "$patch"
git apply --check --reverse --whitespace=error-all "$patch"
# Materialize just the added files. Reuse the current checkout's base files read-only.
mkdir "$tmp/new files"
(cd "$tmp/new files" && git apply --no-index --check --whitespace=error-all "$patch" && git apply --no-index --whitespace=error-all "$patch")
for file in "${files[@]}"; do cmp "$file" "$tmp/new files/$file"; done
for link in src public assets node_modules package.json; do ln -s "$PWD/$link" "$tmp/new files/$link"; done
(cd "$tmp/new files" && node research/phase1/watch/pack.mjs "$tmp/Rebuilt Player Lab.html" 'Baseline fa0d8af' 2201)
cmp "$here/Player Lab.html" "$tmp/Rebuilt Player Lab.html"
if [[ "${1:-}" = "check" ]]; then
  cmp "$patch" "$here/watch.patch"
else
  test ! -e "$here/watch.patch"
  mv "$patch" "$here/watch.patch"
fi
echo "${#files[@]} files match, strict forward/reverse checks passed, byte-identical HTML rebuilt from additions"
cd "$here"
wc -c watch.patch "Player Lab.html" "Player Lab - Baseline.mp4"
shasum -a 256 watch.patch "Player Lab.html" "Player Lab - Baseline.mp4"
