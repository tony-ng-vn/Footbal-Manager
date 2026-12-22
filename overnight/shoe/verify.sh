#!/bin/bash
# From the assigned worktree root, under the shared one-slot job wrapper.
set -euo pipefail
python3 "$S/freeze.py"
python3 "$S/package.py" --verify
python3 "$S/report.py" --check
python3 "$S/receipt.py" --check
python3 - <<'PY'
from pathlib import Path
import json,os,re,subprocess
S=Path(os.environ['S'])
lab=Path(os.environ['LAB'])
testlog=(S/'checks/project-tests.txt').read_text()
assert all(x in testlog for x in ['tests 92','pass 92','fail 0','skipped 0','Controller type check passed.'])
for f in (lab/'README.md',lab/'choice.mjs',S/'HANDOFF.md',S/'METHOD.md',S/'FAILURES.md'):
    assert f.is_file() and f.read_bytes().isascii(),f
names=sorted(str(p) for p in lab.iterdir())
assert len(names)==30
print('Test definitions in the increment',sum(len(re.findall(r"^test\(",p.read_text(),flags=re.M)) for p in lab.glob('*.test.mjs')))
print('All zipped rows, aggregate CSVs, controls, feedback and incremental source verified.')
print('Index status')
assert subprocess.check_output(['git','diff','--cached','--name-only'])==b''
print('No staged changes.')
PY
git status --porcelain --untracked-files=normal
