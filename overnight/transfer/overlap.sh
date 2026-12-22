#!/bin/bash
set -eu
node --single-threaded -v
git rev-parse HEAD
git status --short --branch
git ls-remote origin refs/heads/coordination
git rev-parse origin/coordination
git grep -l -Ei '"(transfer|all)"' origin/coordination -- orders || test "$?" = 1
git worktree list --porcelain | grep '^branch ' | grep -E 'transfer|32-|feet|contact|phase1|review/physical'
rg --threads 1 -l '(^|[^0-9])9[_, ]?885[_, ]?[0-9]{3}([^0-9]|$)' -g '*.md' -g '*.py' -g '*.ts' -g '*.mjs' -g 'protocol*.json' -g 'plan*.json' -g 'freeze*.json' -g '*.sh' -g '!*.min.js' -g '!transfer/**' research docs tests src simulation-engine "$E" --max-filesize 900K | head -40
python3 -B - <<'PY'
import json, pathlib, subprocess
p=pathlib.Path(subprocess.check_output(['git','rev-parse','--git-common-dir'],text=True).strip())/'football-research/holdouts.json'
rows=json.loads(p.read_text())
assert all(t['first']>=9886000 or t['end']<=9885000 for t in rows)
print('Shared holdouts disjoint',len(rows))
PY
