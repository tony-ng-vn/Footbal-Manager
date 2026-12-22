from pathlib import Path
import os,json,hashlib,datetime,sys,subprocess
D=Path(__file__).parent.resolve(); O=D.parent; E=O.parent
P,L=Path(os.environ['P']),Path(os.environ['L'])
sha=lambda b:hashlib.sha256(b).hexdigest()
digest=lambda p:sha(p.read_bytes())
load=lambda p:json.loads(p.read_bytes())
previous=load(D/'previous.json')
proof=load(D/'patch-proof.json')
assert subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==proof['base']
assert subprocess.check_output(['git','diff','--name-only',proof['base']])==b''
files={str(p):digest(p) for root in [P,L] for p in sorted(root.rglob('*')) if p.is_file()}
assert len(files)==proof['priorFiles']+proof['newFiles']
for p,h in previous['sources'].items():assert files[p]==h,p
assert sha(json.dumps(files,sort_keys=True,separators=(',',':')).encode())==proof['effectiveSha256']
for p,v in proof['patches'].items(): assert digest(D/p)==v['sha256']
inputs=['protocol.md','rules-before-fresh.md','reuse.json','patch-proof.json','previous.json',
        '../original.json.gz','../transfer.patch','../receipt-2201.json.gz','../results/original.json','../results/heldout.json',
        '../../shoe/r9.json','../../shoe/ik-limit.json','../../shoe/freeze.json',
        '../../encounter/encounter-increment.patch','../../shoe/shoe-increment.patch',
        'data/original.json','data/original.csv','data/heldout.json','data/heldout.csv','results/role.json',
        'results/refine.json','results/controls.json','results/challenge-original.json',
        'replays/focal.json','replays/original.json','replays/heldout.json']
pins={p:digest(D/p) for p in inputs}
for p in D.glob('data/*.json.gz'):
    if not p.name.startswith('9894'):pins[str(p.relative_to(D))]=digest(p)
pins['motion']=digest(Path('public/motion/actions.bin'))
assert load(D/'replays/focal.json')['source']['receipt']==pins['../receipt-2201.json.gz']
fb=load(D/'feedback.json')[:11]
assert [r['round'] for r in fb]==list(range(1,12))
payload=dict(base=proof['base'],effectiveTree=proof['effectiveTree'],effectiveSha256=proof['effectiveSha256'],files=files,
    fixedInputs=dict(sorted(pins.items())),firstElevenRounds=sha(json.dumps(fb,sort_keys=True).encode()),
    starts=[[s,v] for s in [9894600,9894601] for v in ['base','ends','plans']],
    rule='No tuning. Preserve every pass and the first actual surface or earlier veto. Fixed-actor estimates are diagnostic. See rules-before-fresh.md.')
p=D/'freeze.json'
if sys.argv[1:]==['check']:
    r=load(p)
    print('Seal',r.pop('utc'),r.pop('node'))
    assert payload==r
else:
    assert not list((D/'data').glob('9894*')) and not (D/'data/fresh.json').exists()
    assert all(v['refinement']['ok'] for v in load(D/'results/challenge-original.json'))
    assert '38' in (D/'checks/focused.txt').read_text()
    assert load(D/'data/original.json')['passes']==45 and load(D/'data/heldout.json')['passes']==49
    payload.update(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),node=subprocess.check_output(['node','--single-threaded','--version'],text=True).strip())
    with p.open('x') as f: print(json.dumps(payload,indent=2),file=f)
    print('Sealed before first independent configuration',payload['utc'])
print(len(files),'source files,',len(pins),'inputs, hash',digest(p))
