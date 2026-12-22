"""Read only the named sealed games. Never execute code from exchange receipts."""
import hashlib, os, json, subprocess as sp, gzip, tempfile, time
from pathlib import Path
from contextlib import contextmanager

HERE=Path(__file__).resolve().parent
OUT=Path(os.environ['QUIET_OUT'])
B=Path(os.environ['QUIET_EXCHANGE']).resolve()
P=B/'receipts'
BASE='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
PATCH='9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7'
GAMES={'index':('111D',9898104),'comparison':('111',9898104),'repeat':('111D',9898107)}
def sha(b): return hashlib.sha256(b).hexdigest()
def read(p): return json.loads(p.read_bytes())
def save(name,x):
    with (OUT/name).open('x') as fp: json.dump(x,fp,indent=1,allow_nan=False);fp.write('\n')
def digest(p):return sha(p.read_bytes())
def checked(p,h):
    assert digest(p)==h, p.name
def recorder(mode):
    data=(P/'match-check.mjs').read_text()
    a=data.index("if(mode==='swap')")
    b=data.index('let start=performance.now()')
    extra='one-value.mjs' if len(mode)==4 else 'factors.mjs'
    return (data[:a]+(P/extra).read_text()+data[b:].replace(
      ' assert.equal(f.tick,samples++)',' inspectStart(f)\n assert.equal(f.tick,samples++)')
      +'\nassert.equal(initial,JSON.stringify(c))\nassert.equal(starts.length,2)\nwriteFileSync("starts.json",JSON.stringify(starts),{flag:"wx"})\n')
def preflight():
    assert __debug__ and sp.check_output(['git','rev-parse','HEAD'],text=True).strip()==BASE
    assert not sp.check_output(['git','diff','--name-only','HEAD','--','src','tests','package.json'])
    assert sp.check_output(['node','-v'],text=True).strip()=='v24.13.0'
    checked(B/'Joint.patch',PATCH)
    m=read(P/'joint-freeze.json')
    assert m['base']==BASE and m['patch']==PATCH and len(m['after'])==7
    for name,h in m['before'].items(): checked(Path(name),h)
    return m
@contextmanager
def snapshot():
    m=preflight()
    with tempfile.TemporaryDirectory(dir=OUT,prefix='.snapshot-') as tmp:
        w=Path(tmp)
        # Only committed code and the three Joint tests. No shared build or cache.
        names=['src','package.json']+[x for x in m['before'] if x.startswith('tests/')]
        data=sp.check_output(['git','archive',BASE,'--',*names])
        sp.run(['tar','-xf','-','-C',tmp],input=data,check=True)
        for name,h in m['before'].items(): checked(w/name,h)
        sp.run(['git','apply','--whitespace=error-all',str(B/'Joint.patch')],cwd=w,
               env={**os.environ,'GIT_CEILING_DIRECTORIES':str(w.parent)},check=True)
        for name,h in m['after'].items(): checked(w/name,h)
        yield w
def load(which):
    arm,seed=GAMES[which]
    if which=='repeat':
        frozen=read(OUT/'frozen.json')
        for name,h in frozen['files'].items():
            checked((HERE/name[7:] if name.startswith('source/') else OUT/name),h)
    d=P/'factor'/arm/str(seed)
    a=read(d/'passed.json')
    assert (a['mode'],a['seed'],a['node'],a['base'],a['patch'])==(arm,seed,'v24.13.0',BASE,PATCH)
    assert a['command']==['node','--single-threaded','record.mjs',str(seed),arm]
    assert set(a['hashes'])=={'fixture.json','extra.json','events.json.gz','summary.json','changes.json'}
    for name,h in a['hashes'].items():checked(d/name,h)
    runner='value.py' if arm=='111D' else 'factors.py'
    checked(P/runner,a['runner'])
    assert sha(recorder(arm).encode())==a['source']
    f,s,x,c=[read(d/(key+'.json')) for key in ['fixture','summary','extra','changes']]
    assert (f['seed'],s['seed'],s['mode'],s['tick'],x['boundary'],x['samples'])==(seed,seed,arm,108000,1,108001)
    assert (f['homeDirection'],f['halfSeconds'],f['pitch']['length'],f['pitch']['boxDepth'],f['pitch']['boxWidth'])==(1,2700,105,16.5,40.32)
    raw=gzip.decompress((d/'events.json.gz').read_bytes())
    e=json.loads(raw)
    # The shared file is opened only for the requested record. No aggregate outcomes.
    ref=read(P/'values-confirm.json')['raw'][str(seed)][arm]
    assert sha(raw)==s['eventHash']==ref['event'] and len(e)==s['events']
    assert digest(d/'changes.json')==s['coachHash']==ref['coach']
    assert s['finalHash']==ref['final'] and s['score']==ref['metrics']['goals']
    assert len(a['start'])==2 and all(len(v)==22 for v in a['start'])
    return dict(arm=arm,seed=seed,d=d,passed=a,fixture=f,summary=s,extra=x,changes=c,events=e,ref=ref)
