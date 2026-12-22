from pathlib import Path
import hashlib,json,os,shutil
out=Path(os.environ['O'])
e=out/'evidence'
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for d in [e,e/'film',e/'before',e/'rounds']:
    d.mkdir(exist_ok=True)
if (out/'corrected').is_dir(): (out/'corrected').rename(out/'stills')
stills=out/'stills'
for p in sorted(out.glob('check-*.jpg')):p.rename(e/'film'/p.name)
same=[]
for p in sorted(out.glob('*.jpg')):
    q=stills/p.name
    assert q.exists()
    if digest(p)==digest(q):same.append(p.name)
    else:assert p.name in ['left-boots.jpg','left-markers.jpg']
    p.rename(e/'before'/p.name)
assert set(same)=={'whole-player.jpg','wrong-foot.jpg','moving-strike.jpg','phone.jpg','measurements.jpg'}
for p in sorted(out.glob('round*.json')):p.rename(e/'rounds'/p.name)
for p in list(out.iterdir()):
    if not p.is_file() or p.name in ['protocol.md','feedback.json','cpu.jsonl','timed.py','run.sh','patches.py','reproduce.sh','patch-audit.json','final-check.py']:continue
    if p.suffix in ['.log','.txt','.mjs','.sh','.py','.json','.m']:p.rename(e/p.name)
print('Identical unaffected JPEGs:',same)
print('Hardware correction retained separately in stills/.')
print('Recorded rounds',len(json.loads((out/'feedback.json').read_text())))
