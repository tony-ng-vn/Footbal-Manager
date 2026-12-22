set -euC
test "$(git rev-parse HEAD)" = "fa0d8af952a83b95c6d4e3617247448be6d6aa90"
git branch --show-current
git status --short -- src tests research/phase1/validation
test -z "$(git status --short -- src tests)"
remote=$(git ls-remote origin refs/heads/coordination | cut -f1)
echo "$remote"
test "$remote" = "$(git rev-parse origin/coordination)"
test "$remote" = "38e33b92d94c68ce96c3c90715a6892daf056bcf"
shasum -a 256 -c "$V/freeze.sha256"
du -sh "$A" "$A/data" "$K" "$(dirname "$X")"
python3 - <<'PY'
from pathlib import Path
import os,json,hashlib,subprocess
a=Path(os.environ['A'])
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
record=json.loads((a/'lock.json').read_text())
for p,v in record['files'].items():
    assert sha(p)==v, p
print("Rechecked",len(record['files']),"locked paths")
registry=Path(subprocess.check_output(['git','rev-parse','--git-common-dir'],text=True).strip()).resolve()/'football-research/holdouts.json'
print('Common registration unchanged',sha(registry)==record['priorLedger'])
assert not [r for r in json.loads(registry.read_text()) if r['first']<9841100 and r['end']>9841000]
x=Path(os.environ['X'])
for s in ['stock','joint']:
    checked=json.loads((x/(s+'.json')).read_text())
    for path,expected in checked.items(): assert sha(x/s/path)==expected
    print(s,len(checked),'exported paths still identical')
print('No overlapping external registration')
print('Staged file count',len(subprocess.check_output(['git','diff','--cached','--name-only'],text=True).splitlines()))
PY
