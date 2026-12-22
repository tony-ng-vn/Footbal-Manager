from pathlib import Path
import os,hashlib,subprocess,sys,json
from datetime import datetime,timezone
C=Path(__file__).resolve().parent
D=Path('research/phase1/encounter-clock')
E=C.parent
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
prior=json.loads((E/'freeze.json').read_text())
files={p:sha(p) for p in prior['files']}
assert files==prior['files']
assert subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==prior['base']
assert sha(E/'encounter.patch')=='357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750'
assert sha(D/'PROTOCOL.md')==sha(C/'selection.md')
assert not list(D.rglob('__pycache__'))
code=sorted(p for p in D.rglob('*') if p.is_file() and p.name!='seal.json')
for p in code:
    assert p.suffix in ['.md','.py','.json','.mjs']
    b=p.read_bytes()
    assert b.decode('ascii') and b'/Users/' not in b
    assert not any(s.rstrip()!=s for s in b.splitlines()),p
    files[str(p)]=sha(p)
schedule=json.loads((D/'blocks.json').read_text())
keys=[spec['first']+i for spec in schedule.values() for i in range(spec['batch']*spec['batches'])]
assert len(set(keys))==len(keys)==120 and all(9884000<=k<9885000 for k in keys)
docs=['PLAN.md','selection.md','original.json','preflight.txt','coordination-freeze.txt','feedback-dev.json',
      'round0b.json','round1.json','round2.json','round3.json','round4.json','round5.jsonl.gz','round6.json',
      'round7.jsonl.gz','round8.jsonl.gz','tests2.txt','shoe-modules.txt','../encounter.patch',
      '../../receipts/duel-audit-final.json','../../shoe/shoe-increment.patch']
data={'base':prior['base'],'schedule':schedule,'source':files,'evidence':{p:sha(C/p) for p in docs}}
target=C/'freeze.json'
if '--seal' in sys.argv:
    assert not (C/'fresh').exists() and not (C/'report').exists()
    assert not (D/'seal.json').exists() and not target.exists()
    assert '/fresh.mjs' not in (C/'compute.jsonl').read_text()
    assert len(json.loads((C/'feedback-dev.json').read_text()))==9
    data['created']=datetime.now(timezone.utc).isoformat()
    for f in [target,D/'seal.json']:
        with f.open('x') as output:
            output.write(json.dumps(data,indent=2)+'\n')
stored=json.loads(target.read_text())
data['created']=stored['created']
assert data==stored and sha(target)==sha(D/'seal.json')
print(data['created'],len(files),'source and dependency checksums including',len(code),'new files')
print(len(docs),'input hashes',len(keys),'disjoint draws. SHA256',sha(target))
