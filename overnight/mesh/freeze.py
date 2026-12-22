"""Pin the tested code, decisions and development evidence before other cuts."""
import datetime, hashlib, json, os, sys
from pathlib import Path
M=Path(__file__).resolve().parent
D=M.parent/'transfer/later'
def sha(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def load(path):return json.loads(Path(path).read_bytes())
p=load(M/'patch-proof.json')
check=sys.argv[1:]==['check']
assert check or len(sys.argv)==1
out=M/'freeze.json'
prior=load(out) if check else None
assert p['base']=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert p['previousTree']=='82df867ac990300c6f754e17aca8ab1a8238ea37'
assert sha(D/'later-full.patch')==p['laterSha256']=='7924597e8b21d95ab5e05b1b9873240e2eb781302f4067226dabde1913862d43'
assert len(p['files'])==52
for name,h in p['files'].items():assert sha(name)==h,name
for name,info in p['patches'].items():assert sha(M/name)==info['sha256']
assert {str(v) for v in Path('research/phase1').rglob('*') if v.is_file()}==set(p['files'])
fixed=['protocol.md','tests-plan.md','patch-proof.json','mesh-full.patch','mesh-increment.patch',
       'baseline.json','trial.json','height.json','initial-sweep.json','columns.json','crossing.json',
       'brackets.json','localize.json','near-pose.json','principal.json','principal-proof.json',
       'refined.json','refined-proof.json','direct.json','direct-proof.json','direct-earlier.json',
       'direct-earlier-proof.json','checks/focused.txt','checks/primary-validation.txt','checks/native-proof.txt',
       'check.py','verify-input.py','package.py','freeze.py','run.sh','meter.py','challenge.sh',
       '../transfer/receipt-2201.json.gz','../transfer/later/freeze.json',
       '../transfer/later/data/9894601-plans.json.gz','../transfer/later/data/9894601-base.json.gz']
feedback=load(M/'feedback.json')
assert len(feedback)>=10 and [v['round'] for v in feedback[:10]]==list(range(1,11))
if not check:
    assert len(feedback)==10 and not any((M/(v+'.json')).exists() for v in ['plans','base','negative','pressure'])
index=dict(utc=prior['utc'] if check else datetime.datetime.now(datetime.timezone.utc).isoformat(),
            base=p['base'],previousTree=p['previousTree'],effectiveTree=p['effectiveTree'],
            selector='9894601 plans, then base if affordable, first chronological open, middle or closing teammate pass. Retain the result without tuning. If affordable, 2201 negative then pressure as independent cuts.',
            main='One affine chord per clipped interval, all joins, full 231 pairs, zero extra padding and original material test. First failed proof censors. Only exact positive witnesses prove crossing.',
            reference='All 22, four pieces per interval and refined ball scan for focus, plus two independent direct replay checks.',
            feedbackThrough10=hashlib.sha256(json.dumps(feedback[:10],sort_keys=True).encode()).hexdigest(),
            files=p['files'],fixed={name:sha(M/name) for name in fixed},
            motion=sha('public/motion/actions.bin'))
if check: assert prior==index
else:
    with out.open('x') as f:print(json.dumps(index,indent=2),file=f)
print('Frozen source and evidence checks',len(index['files']),len(fixed),index['utc'],sha(out))
