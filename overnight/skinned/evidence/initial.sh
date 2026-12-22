set -euo pipefail
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git status --short --branch
git diff --quiet && git diff --cached --quiet
p="$F/feet.patch"
echo "3a0118596ed1c6371522a02dba4c9dc96265e4de3badd937fa5d2fd2668976e5  $p" | shasum -a 256 -c
test "$(grep -c '^diff --git ' "$p")" -eq 11
git apply --stat "$p"
git apply --check --whitespace=error-all "$p"
git apply --whitespace=error-all "$p"
git apply --reverse --check "$p"
shasum -a 256 -c "$F/frozen.sha256"
shasum -a 256 "$p" "$F/traces.json.gz" "$W/watch.patch"
node -v
