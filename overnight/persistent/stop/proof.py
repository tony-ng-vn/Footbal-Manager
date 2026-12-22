"""Final receipt checks, run once under the single slot. Does not run any sweeps."""
import json,os,hashlib,re,gzip
from pathlib import Path
o=Path(__file__).resolve().parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def data(name):return json.loads((o/name).read_bytes())
def raw(name):return json.loads(gzip.decompress((o/name).read_bytes()))
freeze=data('FREEZE.json')
paths=Path(os.environ['L'])
for key in ('solver','full','incremental'):
 p=o/(key+'.patch')
 assert sha(p)==freeze[key]['sha256']
 assert b'/Users/' not in p.read_bytes()
for folder,key in [('candidate','full'),('solver-only','solver')]:
 assert all(sha(paths/folder/rel)==h for rel,h in freeze[key]['files'].items())
assert all(sha(o/r)==h for r,h in freeze['checks'].items())
assert all(sha(o.parent.parent/r)==h for r,h in data('inputs.json').items())
assert freeze['parent']==sha(o.parent/'full.patch')
assert sha(o/'bearing.json')==sha(o.parent/'bearing.json')
assert sha(o/'stop.json')==sha(o.parent/'stop.json')
assert len(freeze['guards'])==3 and all('24' in q for q in freeze['guards'][1:])
notes=data('feedback.json');assert len(notes)>=30
assert all(r['round']==i and r.get('hypothesis') and r.get('outcome') and r.get('next') for i,r in enumerate(notes))
direct=data('direct-blind.json');assert direct['rows']==384 and not direct['counts']
pairs=data('axial.json')
assert len(pairs['pairs'])==9 and all(set(q['counts'])=={q['ref']['ballGroups']} for q in pairs['pairs'])
assert pairs['sole']['locked']['counts']==[0]*7
assert pairs['dryMax']['v']<1e-5 and pairs['dryMax']['x']<1e-6 and pairs['dryMax']['W']<1e-6
rows=data('comparison.json')
assert rows['candidate-dev']['starts']==120 and rows['candidate-fresh']['starts']==96
assert rows['candidate-fresh']['fingerprint']==rows['verified-fresh']['fingerprint']
assert rows['candidate-fresh']['faults']==[['angled-9887016-0',32,'Boot contact did not converge within the physics step',24]]
assert rows['motor']['candidate']['source']==rows['motor']['verified']['source']
assert rows['motor']['candidate']['cases']['9887500-press']['events']==88
assert rows['motor']['candidate']['cases']['9887500-press']['minGap']<-.002
assert len(data('restart-candidate.json')['paths'])==4
assert sum(bool(q.get('fault')) for q in data('restart-candidate.json')['paths'])==2
assert data('dense.json')['report'][-1]['rows'][0]['count']==255
assert len(raw('witness.json.gz')['angled-9887016-0']['items'][-1]['obs']['a']['prefix'])==24
assert sum(q['events'] for q in data('audited.json').values())==1275
assert len(raw('ledger-corrected.json.gz'))==1275
assert 'tests 116' in (o/'regression.log').read_text() and 'pass 115' in (o/'regression.log').read_text()
assert 'tests 15' in (o/'portable.log').read_text() and 'pass 35' in (o/'portable.log').read_text()
assert 'diagnostics 0' in (o/'types-final.log').read_text()
for f in o.glob('*.md'):
 msg=f.read_text()
 assert msg.isascii(),f.name
 for link in re.findall(r'\]\(([^)]+)\)',msg):
  if link.startswith('https://') or link in {'SHA256SUMS','CHECKS.json'}:continue
  assert (o/link.split('#')[0]).is_file(),link
print('Verified frozen hashes and inputs, 24-group guard and failed prefix, axial and solver tests, paired starts, stock regression, linked evidence and unfiltered contact ledger.')
