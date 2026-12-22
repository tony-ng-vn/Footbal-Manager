set -euo pipefail
bash "$S/coordination.sh"
(cd "$S"; shasum -a 256 -c --quiet SHA256SUMS)
(cd "$O"; shasum -a 256 -c --quiet SHA256SUMS)
shasum -a 256 -c --quiet "$S/freeze.sha256"
shasum -a 256 -c --quiet "$P/before-capture.sha256"
cmp "$F/traces.json.gz" "$S/inputs/traces.json.gz"
cmp public/motion/actions.bin "$S/inputs/actions.bin"
echo "Earlier checksums, frozen data, render sources, page and time map match."
git rev-parse --verify HEAD
git branch --show-current
git ls-files public/motion/actions.bin
git status --short --untracked-files=normal -- . ':!node_modules'
echo "Check exact patch rebuild, no edits to the working index."
shasum -a 256 "$P"/stance-release*.patch > "$P/patches.sha256"
python3 -B "$P/patches.py"
shasum -a 256 -c --quiet "$P/patches.sha256"
echo "Both source patches reproduce byte for byte."
printf 'Files in previous viewer and stance manifests\n'
wc -l "$O/SHA256SUMS" "$S/SHA256SUMS"
wc -c "$P/Stance.mp4" "$P/Stance.html"
