"""Check reserve authority, the exact two inputs and frozen scoring code before the first fixture."""
import datetime
import hashlib
import json
import os
from pathlib import Path
import subprocess

A = Path(__file__).resolve().parent
V = A.parent
D = V.parent
K = Path("research/phase1/validation/acceptance")
root = Path.cwd()
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()
obj = lambda f: json.loads(Path(f).read_text())
git = lambda *args: subprocess.check_output(["git",*args],text=True).strip()
base = "fa0d8af952a83b95c6d4e3617247448be6d6aa90"
patch = "9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7"
assert not any((A/f).exists() for f in ('opened.jsonl','data','failures.jsonl','lock.json','lock.digest'))
assert git('rev-parse','HEAD') == base and sha(D/'Joint.patch') == patch
assert not git('status','--porcelain','--','src','tests')
assert git('rev-parse','origin/coordination') == "38e33b92d94c68ce96c3c90715a6892daf056bcf"
assert "Holdout ranges 10 overlap []" in (A/'pre-lock.log').read_text()
assert "No reserve opened." in (A/'refuse.log').read_text()
assert "All six JSON probes identical" in (A/'rebuild.log').read_text()
assert "tests 34" in (A/'joint-tests.log').read_text() and "pass 34" in (A/'joint-tests.log').read_text()
assert "fail 4" in (A/'red-tests.log').read_text()
assert not obj(A/'r3-fractions.json')['errors']
assert len(obj(A/'r9.json')['rejected']) == 13
assert obj(A/'r9.json')['reduced']['conclusion'] == 'fails'
assert obj(A/'r9-cross.json')['counts']['pairs'] == 4
registrations = Path(git('rev-parse','--git-common-dir')).resolve()/'football-research/holdouts.json'
others = obj(registrations)
assert not [r for r in others if r['first'] < 9841100 and r['end'] > 9841000]
pack = obj(A/'pack.json')
assert pack['base'] == base
assert pack['joint'] == obj(A/'extract.json')['jointTree']
assert obj(D/'receipts/joint-freeze.json')['patch'] == patch
proof = {str(k):v for k,v in pack['sources'].items()}
for f,v in proof.items():
    assert sha(f) == v
assert {str(p) for p in K.iterdir()} <= set(proof.keys())
for f,r in pack['patches'].items():
    assert sha(A/f) == r['sha256']
    proof[str(A/f)] = r['sha256']
for s in ('stock','joint'):
    x = Path(os.environ['X'])
    assert sha(A/(s+'.json')) == sha(x/(s+'.json'))
    for f,h in obj(x/(s+'.json')).items():
        assert sha(x/s/f) == h
for file in [D/'Joint.patch',D/'receipts/joint-freeze.json',V/'validation.patch',V/'protocol.json',V/'gate-plan.json',
             V/'HANDOFF.md',V/'causal-cover/HANDOFF.md',V/'causal-cover/validation.patch',A/'protocol.md',
             A/'panel.md',A/'pack.json',A/'meter.py',A/'batch.sh',A/'lock.py',A/'pre-lock.log',A/'mentions.txt',
             A/'stock.json',A/'joint.json',A/'refuse.log',A/'rebuild.log',A/'r8.jsonl',A/'r9.json',
             A/'r9-cross.json',*sorted(A.glob('round*.md'))]:
    proof[str(file)] = sha(file)
keys = [f'{opponent}/{seed}/{direction}' for seed in range(9841000,9841012)
        for opponent in ['compact','advanced'] for direction in [1,-1]]
ledger = [json.loads(line) for line in (A/'cpu.jsonl').read_text().splitlines()]
assert sum(r['cpu'] for r in ledger) < 38
record = dict(base=base,patch=patch,opened=0,keys=keys,excluded=[9841012,9841099],
    runtime=subprocess.check_output(['node','--version'],text=True).strip(),files=proof,
    otherRegistrations=len(others),priorLedger=sha(registrations),priorRounds=sha(A/'feedback.json'),
    cpuBefore=ledger[-1]['total'],time=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z'))
with (A/'lock.json').open('x') as out:
    print(json.dumps(record,indent=2,sort_keys=True),file=out)
with (A/'lock.digest').open('x') as out:
    print(sha(A/'lock.json'),file=out)
(A/'data').mkdir()
print(record['time'],sha(A/'lock.json'),len(proof),'files locked,',len(keys),'planned pairs,',record['opened'],'opened')
