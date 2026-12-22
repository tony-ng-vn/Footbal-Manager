"""Repeat one evidence group in a fresh temporary directory, serially, from the checkout root."""
from pathlib import Path
from tempfile import TemporaryDirectory
from hashlib import sha256
import os, subprocess, sys
S=Path(__file__).resolve().parent
A=Path('research/phase1/stance')
I=S/'inputs'
F=S.parents[1]/'feet'/'follow-through'
source=I/'traces.json.gz'
mode,=sys.argv[1:]
def checkhash(root,path):
    for line in path.read_text().splitlines():
        digest,name=line.split('  ',1)
        assert sha256((root/name).read_bytes()).hexdigest()==digest, name
def match(path,ref=None):
    data=path.read_bytes()
    assert data==(ref or S/path.name).read_bytes(), (path,sha256(data).hexdigest())
    print('matched',sha256(data).hexdigest(),len(data),path.name,flush=True)
def run(*args):
    print('running',args[0],flush=True)
    subprocess.run(['node','--single-threaded',*args],check=True,stdout=subprocess.DEVNULL)
checkhash(I,I/'SHA256SUMS')
checkhash(Path.cwd(),S/'freeze.sha256')
match(Path('public/motion/actions.bin'),I/'actions.bin')
with TemporaryDirectory(prefix='rebuild-',dir=S) as scratch:
    out=Path(scratch)
    if mode=='offline':
        run(A.parent/'feet'/'export.mjs',out)
        match(out/'traces.json.gz',source)
        if F.exists():
            for name in ['Right.csv','Left.csv','inspection.html']:
                match(out/name,F/name)
        page=out/'Support study.html'
        run(A/'pack.mjs',source,page)
        match(page)
        run(A/'verify.mjs',page,source,out)
        for name in ['offline.json','events.json']:
            match(out/name)
        subprocess.run(['node','--single-threaded',A/'controls.mjs',out],check=True)
    elif mode=='stance':
        run(A/'source.mjs',source,out)
        run(A/'diagnose.mjs',source,out/'diagnosis-corrected.json')
        run(A/'trial.mjs',source,'stride',out/'stride.json')
        run(A/'challenge.mjs',source,'stride',out/'stride-challenge.json')
        run(A/'switches.mjs',source,out/'stride-switches.json','stride')
        for name in ['anchors.json','anchor-Right.csv','anchor-Left.csv','diagnosis-corrected.json',
                     'stride.json','stride-challenge.json','stride-switches.json']:
            match(out/name)
    elif mode=='geometry':
        run(A/'collision.mjs',source,out/'collision.json')
        run(A/'contacts.mjs',source,out/'contact-witness.json')
        run(A/'deliveries.mjs',source,out/'deliveries.json',I/'skin.json')
        run(A/'sight.mjs',source,out/'sight.json')
        run(A/'projection.mjs',source,out/'rear.json','rear')
        for name in ['collision.json','contact-witness.json','deliveries.json','sight.json','rear.json']:
            match(out/name)
        subprocess.run([sys.executable,'-B',A/'contacts-check.py',source,out/'contact-witness.json'],check=True)
    elif mode=="roll":
        run(A/"roll.mjs",source,out/"roll.json")
        match(out/"roll.json")
        subprocess.run([sys.executable,"-B",S/"turf.py"],check=True)
    elif mode=='pressure':
        for scope,name in [('pair','pair.json'),('all','pressure.json')]:
            run(A/'pressure.mjs',I,out/name,scope)
            match(out/name)
    else:
        raise SystemExit('Use offline, stance, geometry, roll or pressure')
print(mode,'complete',flush=True)
