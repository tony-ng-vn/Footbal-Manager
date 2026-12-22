set -eu
base=$(dirname "$1")
out="$1/ownership.txt"
{
date -u; git status -sb; git rev-parse HEAD; node --version
shasum -a 256 "$base/validation/acceptance/full.patch"
git apply --check --whitespace=error-all "$base/validation/acceptance/full.patch"
rev=38e33b92d94c68ce96c3c90715a6892daf056bcf
echo "Coordination $rev"
git grep -l -e '"tactics"' -e '"passer"' "$rev" -- orders | while read -r path; do
  git show "$path"
  id=$(basename "$path" .json)
  for role in tactics passer; do
    p=$(git ls-tree -r --name-only "$rev" "reports/$id/$role" | tail -1)
    if test -n "$p"; then git show "$rev:$p"; fi
  done
done
echo "Potential development panel overlaps in sources, receipts and shared registry:"
rg -j1 -n --no-heading --max-columns 200 --max-columns-preview '(^|[^0-9.])9_?898_?[0-9]{3}([^0-9]|$)' research src tests ../*/research/phase1 "$base" "$(git rev-parse --git-common-dir)/football-research/holdouts.json" -g '*.{md,mjs,js,py,sh,ts,json,jsonl}' -g '!**/expose/**' -g '!**/node_modules/**' -g '!**/artifacts/**' -g '!**/rebuilt/**' -g '!**/acceptance/data/**' -g '!**/package-*/**' --max-filesize 3M || test "$?" = 1
} > "$out"
head -6 "$out"; grep -E 'status|Potential development|9898|9_898' "$out" | cut -c1-220 | head -50
