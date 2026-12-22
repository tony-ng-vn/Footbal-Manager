"""Check the saved acceptance folder in an isolated private Git index. Never generate fixtures."""
import gzip
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

A = Path(__file__).resolve().parent
K = Path("research/phase1/validation/acceptance")
get = lambda p: json.loads(Path(p).read_text())
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()
lock = get(A/'lock.json')
pack = get(A/'pack.json')
assert sha(A/'lock.json') == (A/'lock.digest').read_text().strip()
assert sha(A/'development-feedback.json') == lock['priorRounds']
assert len(lock['keys']) == 48 and lock['opened'] == 0
assert {p.name for p in (A/'data').iterdir()} == {
    f'{group}-{i:02d}.json.gz' for group,n in [('measure',48),('repeat',4)] for i in range(n)}
assert not (A/'failures.jsonl').exists()
assert all(sha(A/f) == r['sha256'] for f,r in pack['patches'].items())
full = (A/'full.patch').read_bytes()
joint = full[:20524]
assert hashlib.sha256(joint).hexdigest() == lock['patch']
assert full[20524:] == (A/'validation.patch').read_bytes() == (A/'after-Joint.patch').read_bytes()
assert full.endswith((A/'only-new-tests.patch').read_bytes())
log = []
for batch in [*range(6),'repeat']:
    for s in (A/f'held-{batch}.log').read_text().splitlines():
        if s.startswith('{"mode":'):
            r = json.loads(s)
            data = A/'data'/f"{r['mode']}-{r['i']:02d}.json.gz"
            assert sha(data) == r['hash']
            log.append(r)
assert len(log) == 52
opened = [json.loads(s) for s in (A/'opened.jsonl').read_text().splitlines()]
for j,(r,b) in enumerate(zip(log,opened,strict=True)):
    assert (b['i'], b['mode'], b['key']) == (r['i'], r['mode'], r['key'])
    assert r['key'] == lock['keys'][r['i']]
    assert lock['time'] < b['time'] <= r['time']
    assert b['lock'] == sha(A/'lock.json')
    if j: assert log[j-1]['time'] <= b['time']
assert set(r['seed'] for r in opened) == set(range(9841000,9841012))
assert len([r for r in opened if r['mode']=='repeat']) == 4
env = dict(os.environ, GIT_OPTIONAL_LOCKS='0', GIT_PAGER='cat', PYTHONDONTWRITEBYTECODE='1',
           NODE_OPTIONS='--v8-pool-size=1', UV_THREADPOOL_SIZE='1')
def git(*args):
    return subprocess.check_output(['git','-c','index.threads=1','-c','core.fsmonitor=false',*args],env=env)
assert git('cat-file','-t',lock['base']).strip() == b'commit'
objects = Path(git('rev-parse','--git-common-dir').decode().strip()).resolve()/'objects'
root = Path.cwd()/'artifacts'/'phase1-validation'
root.mkdir(exist_ok=True,parents=True)
with tempfile.TemporaryDirectory(dir=root) as temp:
    folder = Path(temp)
    (folder/'objects').mkdir()
    env.update(GIT_INDEX_FILE=str(folder/'index'), GIT_OBJECT_DIRECTORY=str(folder/'objects'),
               GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    git('read-tree',lock['base'])
    git('apply','--cached','--check','--whitespace=error-all',A/'full.patch')
    git('apply','--cached','--whitespace=error-all',A/'full.patch')
    assert git('write-tree').decode().strip() == pack['combined']
    tree = folder/'validator'
    git('checkout-index','--prefix='+str(tree)+'/', '--',*pack['sources'].keys())
    assert all(sha(tree/f) == sig for f,sig in pack['sources'].items())
    git('apply','--cached','--reverse',A/'full.patch')
    assert git('write-tree').decode().strip() == pack['reverse']
    for key in ('GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES'):
        del env[key]
    (folder/'Joint.patch').write_bytes(joint)
    validation = tree/K
    export = folder/'inputs'
    env['X'] = str(export)
    prepared = subprocess.check_output(['python3', validation/'prepare.py',folder/'Joint.patch',
                                        validation/'joint-freeze.json',export],env=env)
    assert json.loads(prepared) == get(A/'extract.json')
    raw = subprocess.check_output(['node',validation/'reports.mjs',A],env=env,cwd=export/'stock')
    assert raw == (A/'panel.json').read_bytes()
    fractions = subprocess.check_output(['python3',validation/'crosscheck.py',*sorted((A/'data').glob('measure-*.gz'))],
                                        env=env,cwd=export/'stock')
    assert fractions == (A/'fractions.json').read_bytes()
print(json.dumps(dict(completePatch=sha(A/'full.patch'),verifiedValidatorFiles=len(pack['sources']),
                      reversible=True,sourceSnapshots=json.loads(prepared)['snapshots'],
                      reportsIdentical=True,verifiedFiles=len(log),startsOpenedByThisCheck=0,
                      primaryPairs=48,plainRepeatPairs=4,distinctPrimaryStarts=12,excluded=88),indent=2))
