#!/bin/bash
set -euo pipefail
D=$(cd "$(dirname "$0")" && pwd)
P=$(dirname "$D")
R=research/phase1/delivery
S=$PWD/artifacts/delivery
copy=$S/checked-v2
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git diff --quiet --cached HEAD
git diff --quiet -- src
test ! -e "$copy"
test ! -e "$D/delivery.patch"
mkdir "$copy"
for f in "$R"/*; do
  test -f "$f"
  git diff --no-index --binary -- /dev/null "$f" >> "$D/delivery.patch" || test $? = 1
done
git apply --stat "$D/delivery.patch"
git apply --check --cached --whitespace=error-all "$D/delivery.patch"
git apply --check --reverse --whitespace=error-all "$D/delivery.patch"
export GIT_CEILING_DIRECTORIES="$S"
(cd "$copy"; git apply --whitespace=error-all "$D/delivery.patch")
diff -r "$R" "$copy/$R"
export DELIVERY_ARMS="$S/arms"
function single_node {
  node --single-threaded --v8-pool-size=1 "$@"
}
single_node --test --test-concurrency=1 --test-isolation=none "$copy/$R"/*.test.mjs
single_node "$copy/$R/case.mjs" "$D/openings/2204-stock-plus-both.json.gz" 13 "$S/arms" > "$copy/graze.json"
cmp "$D/graze.json" "$copy/graze.json"
single_node "$copy/$R/case.mjs" "$D/challenge-1/9865201-low-minus-both.json.gz" fork "$S/arms" > "$copy/short-choice.json"
cmp "$D/short-choice.json" "$copy/short-choice.json"
single_node "$copy/$R/report.mjs" "$D/stock" "$D/challenge-0" "$D/challenge-1" > "$copy/validation-final.json"
cmp "$D/validation-final.json" "$copy/validation-final.json"
python3 "$copy/$R/recount.py" "$D/openings" "$D/stock" "$D/challenge-0" "$D/challenge-1" > "$copy/recount-dev.json"
cmp "$D/recount-dev.json" "$copy/recount-dev.json"
echo "Recovered files, both counterexamples, minute analysis and independent recount matched."
shasum -a 256 "$D/delivery.patch" "$P"/{turf/validation/turf.patch,reach/interpolation/reach.patch}
