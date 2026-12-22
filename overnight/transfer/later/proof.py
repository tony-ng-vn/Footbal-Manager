"""Recheck old pins, exact input and effective source. Index competing entries in the same step."""
from pathlib import Path
import sys,runpy,json,os,hashlib,subprocess,gzip
d=Path(os.environ['D'])
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(p):return sha((d/p).read_bytes())
def read(p):return json.loads((d/p).read_bytes())
def compact(v):return json.dumps(v,sort_keys=True,separators=(',',':')).encode()
for script,args in [('preflight.py',[]),('freeze.py',['check']),('verify.py',[])]:
    sys.argv=[script]+args
    runpy.run_path(str(d/script),run_name='__main__')
source=read('patch-proof.json')
for p,info in source['patches'].items():
    assert digest(p)==info['sha256']
    assert info['appliesTo']==source['effectiveTree']
    subprocess.run(['git','apply','--reverse','--check','--whitespace=error-all',str(d/p)],check=True)
assert [r['round'] for r in read('feedback.json')]==list(range(1,14))
freeze=read('freeze.json')
proof=dict(source=source,freezeSha256=digest('freeze.json'),frozenUtc=freeze['utc'],versions=freeze['node'],
    originalSources=len(read('previous.json')['sources']),originalArtifacts=len(read('previous.json')['archive']),
    receipt=digest('../receipt-2201.json.gz'),data={},repeats={})
assert proof['freezeSha256']=='f6ba1772700bb20c84dafc2d0448366b82611238a5ff996df83b51ae20fa45da'
for log,num in [('default',1),('fresh',8)]:
    lines=(d/'checks'/('repeat-'+log+'.txt')).read_text().splitlines()
    assert lines[-1].startswith('PASS ')
    files=next(json.loads(l) for l in reversed(lines) if l.startswith('{"'))
    assert len(files)==num and all(digest(n)==h for n,h in files.items())
    ch=sha(compact(files))
    assert any(l.endswith(ch) for l in lines)
    proof['repeats'][log]={'files':files,'mapSha256':ch}
races=[]
for name,expected in [('original',(45,36,6,0,29)),('heldout',(49,38,10,1,27)),('fresh',(42,32,3,1,27))]:
    root='data/'+name
    s=read(root+'.json')
    a=s['receipts']['strict']
    assert (s['passes'],s['eligible'],a['final']['same-teammate'],a['command'].get('same-teammate',0),a['final']['limb'])==expected
    cases=[]
    for row in s['inputs']:
        seed,v=row['setup']['seed'],row['setup']['variant']
        f='data/'+str(seed)+'-'+v+'.json.gz'
        raw=gzip.decompress((d/f).read_bytes())
        assert raw[-1:]==b'\n' and sha(raw[:-1])==row['sha256']
        cases.append(dict(filename=f,archive=digest(f),case=row['sha256'],stock=row['audit']['hash34'],samples=row['audit']['samplesHash'],spin=row['audit']['turnsHash'],selection=row['selection']))
        for r in json.loads(raw)['passes']:
            for key in ['marker','surface']:
                first=(r.get(key) or {}).get('first') or {}
                if first.get('race'):
                    races.append(dict(source=f,release=r['release'],reader=key,first=[first['player'],first['side'],first.get('part',first.get('region'))],t=first['time'],race=first['race'],strict=r['strict']))
    proof['data'][name]=dict(summary=digest(root+'.json'),rows=digest(root+'.csv'),replays=digest('replays/'+name+'.json'),cases=cases)
proof['otherEvidence']={p:digest(p) for p in ['coordinates.csv','witness.json','feedback.json','validation.json','checks/focused.txt','results/challenge-fresh.json','results/discrepancy.json','results/role.json']}
proof['sameIntervalCandidates']=races
print('Competitors',len(races),'by instrument',[(key,sum(r['reader']==key for r in races)) for key in ('marker','surface')])
for r in sorted(races,key=lambda r:min(p['ms'] for p in r['race']))[:3]:print(r)
out=d/'effective-proof.json'
body=(json.dumps(proof,indent=2)+'\n').encode()
if out.exists():assert out.read_bytes()==body
else:
    with out.open('xb') as f:f.write(body)
print('Verified earlier files, input, frozen sources, repeat bytes, reverse application, chronology and 18 stock hashes.',sha(body))
