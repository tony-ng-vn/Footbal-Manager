"""File earlier drafts separately and losslessly compress only this run's superseded results."""
from pathlib import Path
from hashlib import sha256
import gzip
S=Path(__file__).resolve().parent
history=S/'history'
logs=S/'checks'
history.mkdir(exist_ok=True)
logs.mkdir(exist_ok=True)
def put(src,dest):
    if src.exists():
        assert not dest.exists()
        src.rename(dest)
def pack(p,digest=None):
    if not p.exists(): return
    b=p.read_bytes()
    if digest: assert sha256(b).hexdigest()==digest, (p,sha256(b).hexdigest())
    dest=p.with_name(p.name+'.gz')
    assert not dest.exists()
    dest.write_bytes(gzip.compress(b,compresslevel=3,mtime=0))
    assert gzip.decompress(dest.read_bytes())==b==p.read_bytes()
    p.unlink()
    print('Preserved',p.name,len(b),dest.stat().st_size,sha256(b).hexdigest())
pack(S/'rejected'/'preflight.html','15770b5929b3079889de27d870d92008e0a092d4b28d57097a3f14ff1f4edb77')
pack(S/'rejected'/'old-lens'/'Support study.html','e0da32eaaad54e2b74b70ac7ed67ab3108ebbb7885267729715d68b1d0e956af')
pack(S/'original'/'baseline.json')
for name in ['original','rejected']:
    put(S/name,history/name)
for pat in ['round*.json','cycle*.sh','test.sh','own-tests.sh','save-inputs.sh','build.sh',
            'freeze.sh','add.py','compare.py','correct-control.py','baseline.sh','schema.py',
            'keys.json','keys-switches.json','switches.json','inverse-keys.json','markers.json',
            'markers-switches.json','markers-motion.json','gait.json','diagnosis.json','challenge.json']:
    for p in S.glob(pat):
        put(p,history/p.name)
        if p.suffix=='.json' and (history/p.name).stat().st_size>50000:
            pack(history/p.name)
for p in S.glob('*.log'):
    put(p,logs/p.name)
