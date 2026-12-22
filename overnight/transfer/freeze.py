from pathlib import Path
from hashlib import sha256
import os,json,datetime,subprocess,sys
O=Path(os.environ['O'])
L=Path(os.environ['L'])
E=Path(os.environ['E'])
digest=lambda p:sha256(p.read_bytes()).hexdigest()
get=lambda p:json.loads(p.read_bytes())
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==base
assert not subprocess.call(['git','diff','--quiet',base,'--','src','research/contact','public/motion'])
sources={str(p):digest(p) for p in sorted(L.rglob('*')) if p.is_file()}
inputs={p.name:digest(p) for p in [O/'protocol.md',O/'original.json.gz',O/'receipt-2201.json.gz',
 E/'feet/follow-through/traces.json.gz',Path('public/motion/actions.bin')]}
f=O/'freeze.json'
if sys.argv[1:] == ['check']:
    old=get(f)
    assert old['sources']==sources and old['inputs']==inputs
    print('Source and input digests match the freeze.')
    raise SystemExit
assert not f.exists() and not (O/'results/heldout.json').exists()
proof=get(O/'results/proof.json')
trial=lambda j:get(O/('trial'+str(j)+'.json'))
for key,n in [('grid',2),('bounds',3),('sensitivity',4),('forward',10),('picture',9)]: assert proof[key]==trial(n),key
assert proof['controls']==trial(6)['fixed']
for name in ['witness.json','inspection.csv','receipt-2201.json.gz']:
    assert (O/name).read_bytes()==(O/'results'/name).read_bytes()
original=get(O/'results/original.json')
assert [r['audit'] for r in original['cases']]==trial(5)['cases']
passes=[p for c in original['cases'] for p in c['passes']]
assert [{k:v for k,v in p.items() if k not in ['opportunities','reaction','adjacentIndex','gapChange']} for p in passes]==trial(5)['rows']
assert [v for c in original['cases'] for v in c['adjacent']]==trial(6)['rows']
assert [v for c in original['cases'] for v in c['invariance']]==trial(7)
assert [dict(p['reaction'],opportunities=p['opportunities']) for p in passes]==[p for c in trial(8) for p in c['cases']]
assert [c['attempts'] for c in original['cases']]==[c['attempts'] for c in trial(8)]
assert [v for c in original['cases'] for v in c['geometry']]==[{k:v for k,v in row.items() if k not in ['seed','release','stock','at','outcome']} for row in trial(11)]
frozen=dict(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),base=base,sources=sources,inputs=inputs,
    rule='First closing 3D marker entry by stock actor within 1e-9 s at original cut. No continuation or tuning.',
    starts=[(seed,v) for seed in (9885800,9885801) for v in ('base','ends','plans')],
    comparison='Original ordinary lateral gait and predefined observation overlay. Preserve all failures and changed actor labels.',
    original=digest(O/'results/original.json'),proof=digest(O/'results/proof.json'))
with f.open('x') as out: print(json.dumps(frozen,indent=2),file=out)
print(frozen['utc'],len(sources),'source files frozen. Exact original trials, arm pairing, proof and portable receipt reproduced.')
