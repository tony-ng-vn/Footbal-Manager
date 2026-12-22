#!/bin/bash
set -eu
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git diff --check
git diff --cached --exit-code --quiet
git diff --binary HEAD -- src/small-match/rules/compression.ts > "$O/compression-only.patch"
git diff --binary --no-index /dev/null tests/compression.test.ts >> "$O/compression-only.patch" || test $? = 1
git apply --cached --whitespace=error-all --check "$O/compression-only.patch"
git apply --reverse --check "$O/compression-only.patch"
git apply --stat "$O/compression-only.patch"
git hash-object src/small-match/rules/compression.ts tests/compression.test.ts
cmp src/small-match/rules/compression.ts "$O/trials/r9.ts"
