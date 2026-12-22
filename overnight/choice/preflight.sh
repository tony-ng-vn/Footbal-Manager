set -euo pipefail
target="$O/See the decision.html"
test ! -e "$target"
shasum -a 256 --quiet -c "$O/checks/refreeze.sha256"
git apply --reverse --check "$C/candidate.patch"
git diff --check
git ls-remote --exit-code origin refs/heads/coordination | tee -a "$O/checks/coordination.txt"
node --single-threaded --check "$L/metal.mjs"
test -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
stage=$(mktemp -d "$O/rebuild.XXXXXXXX")
mkdir "$stage/checks"
trap 'rm -f "$stage/checks/source0.json" "$stage/clip0.gz"; rmdir "$stage/checks" "$stage"' EXIT
node --single-threaded "$L/capture.mjs" "$P" "$stage" 0 repeat > "$stage/checks/source0.json"
cmp "$stage/checks/source0.json" "$O/checks/source0.json"
cmp "$stage/clip0.gz" "$O/clip0.gz"
node --single-threaded "$L/pack.mjs" "$P" "$stage" "$O/proof.tmp" --check > "$O/checks/regenerated.json"
cmp "$O/checks/regenerated.json" "$O/checks/proof-build.json"
cp -n "$O/proof.tmp" "$target"
cmp "$O/proof.tmp" "$target"
shasum -a 256 "$target"
ls -lh "$target"
echo 'Verified fixed inputs, regenerated payload, checks, HTML, guard syntax and patch scope.'
