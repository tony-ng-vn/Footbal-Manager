set -euo pipefail
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git diff --quiet HEAD
node -v
printf '%s  %s\n' 9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7 "$D/Joint.patch" e1d5650add629d9236ba2ce6266a0fb06c09a288c64b4db4aa0ce36a32e488ed "$R/one-setting-p01.json" | shasum -a 256 -c -
git apply --check --whitespace=error-all "$D/Joint.patch"
git apply --whitespace=error-all "$D/Joint.patch"
git apply -R --check "$D/Joint.patch"
git diff --check HEAD
git diff --stat HEAD
git diff --name-only HEAD | xargs shasum -a 256
shasum -a 256 "$R"/one-setting*.json "$R/one-setting.mjs"
