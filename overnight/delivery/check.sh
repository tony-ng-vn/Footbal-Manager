#!/bin/bash
set -euo pipefail
D=$(cd "$(dirname "$0")" && pwd)
R=research/phase1/delivery
S="$PWD/artifacts/delivery"
copy="$S/checked-v2/$R"
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git diff --quiet --cached HEAD
git diff --quiet HEAD -- src tests
git apply --check --cached --whitespace=error-all "$D/delivery.patch"
git apply --check --reverse --whitespace=error-all "$D/delivery.patch"
diff -r "$R" "$copy"
python3 "$D/freeze-v2.py" check
(cd "$D"; shasum -a 256 -c pre-repair/first-27.sha256 | cmp - preserved.log)
python3 "$D/check.py"
echo "Application and reverse check passed. Tracked source, tests and index are unchanged."
git status --short --branch
