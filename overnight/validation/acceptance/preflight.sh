set -eu
node --version
git branch --show-current
git rev-parse HEAD
git status --porcelain -- src tests research/phase1/validation
remote=$(git ls-remote origin refs/heads/coordination | cut -f1)
echo "$remote"
test "$remote" = "$(git rev-parse origin/coordination)"
git grep -nE '"(all|review|validation)"' origin/coordination -- orders | cut -c 1-115
git ls-tree -rl HEAD src | awk '{s+=$4} END {print NR,s}'
shasum -a 256 "$D/Joint.patch" "$D/receipts/joint-freeze.json" "$V/HANDOFF.md" "$V/validation.patch" "$V/causal-cover/HANDOFF.md" "$V/causal-cover/validation.patch"
shasum -a 256 -c "$V/freeze.sha256"
python3 - <<'PY'
import json,subprocess
from pathlib import Path
base=Path(subprocess.check_output(['git','rev-parse','--git-common-dir'],text=True).strip())
a=json.loads((base/'football-research/holdouts.json').read_text())
b=[r for r in a if r['first']<9841100 and r['end']>9841000]
print('Holdout ranges',len(a),'overlap',b)
assert not b
PY
echo 'Check declarations and possible use, filenames only.'
rg --files-with-matches --max-filesize 12M -j1 '(^|[^0-9])9_?841_?0[0-9]{2}([^0-9]|$)' "$D" research ../*/research/phase1 -g '*.{json,jsonl,ts,mjs,js,py,md,sh,txt,csv}' -g '!**/acceptance/**' -g '!**/node_modules/**' -g '!**/artifacts/**' -g '!**/trials/**' -g '!**/results/experiments/**' | head -100
