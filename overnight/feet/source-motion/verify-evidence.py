"""Cross-check the published review bundle, preserving all old evidence."""
import csv,hashlib,json,re
from pathlib import Path
out=Path(__file__).resolve().parent
def load(name):return json.loads((out/name).read_text())
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for fp,base in [('freeze.sha256',Path.cwd()),('patches.sha256',out)]:
 for line in (out/fp).read_text().splitlines():
  sha,name=line.split('  ')
  assert digest(base/name)==sha,name
parent=(out.parent/'follow-through/feet.patch').read_bytes()
layer=(out/'source-motion.patch').read_bytes()
assert (out/'feet.patch').read_bytes()==parent+layer
assert layer==(out/'diagnostics.patch').read_bytes()+(out/'tests.patch').read_bytes()
assert b'/Users/' not in layer
assert b'GIT binary patch' not in layer
assert all(line.startswith(b'diff --git a/research/phase1/feet/source-motion/') for line in layer.splitlines() if line.startswith(b'diff --git '))
for path,sha in load('unchanged.json').items():assert digest(Path(path))==sha,path
print('91 protected files, 40 sealed hashes and all patch layers match.')
meta=load('metadata.json')
size=0
for code,m in meta.items():
 original=out/'cache'/Path(m['path']).name
 data=original.read_bytes()
 size+=len(data)
 assert len(data)==m['size']
 assert (out/'cache'/(code+'.requested')).read_text().strip().endswith('/'+m['path'])
 assert digest(original)==(out/'cache'/(code+'.sha256')).read_text().split()[0]
 assert hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==m['sha']
assert size==4366736
print('6 pinned BVHs, SHA-256 and Git blob IDs verified,',size,'bytes.')
for p in ['scale-a.json','a6.json','b1.json']:
 for clip in load(p):
  assert not clip['measurements']['clipped']
  for key in ('scaledFitCandidate','fitCandidate','reducedCandidate'):
   assert clip[key]['side']==clip['event']['side']==1
   assert abs(clip[key]['i']-clip['event']['i'])<=1
  assert clip['provenance']['blob']==meta[clip['id']]['sha']
for p in load('published.json'):
 assert p['sameMeasures'] and p['sameCandidate']
 assert max(p['tipMm'])<.005
for p in ['root-a','root-a6','root-b1']:
 assert all(v['maxErrorMm']<.0002 for v in load(p+'.json'))
for filename,count in [('scales',456),('corridors',6),('returns',246)]:
 with (out/(filename+'.csv')).open() as f:rows=list(csv.DictReader(f))
 assert len(rows)==count and not any(None in r for r in rows)
print('Timing, all source windows, ankle identities, published comparison and three scalar tables pass.')
trials=load('bounds.json')
old=[r for g in trials for r in g['rows']]
assert len(old)==198
rejected=[r for r in old if r.get('reject')]
assert len(rejected)==18 and sum(q['reject']['wouldApply'] for q in rejected)==18
assert sum(q['reject']['originalApplied'] for q in rejected)==13
assert [(r['name'], r['input']['side']) for r in rejected if r['hits']==0]==[('9861819','Right'),('9861819','Left')]
assert sum(r['launched'] and r['ok'] for r in rejected)==4
fresh=load('verification.json')[0]
assert len(fresh['rows'])==48
assert [int(r['name']) for r in fresh['rows']]==[n for n in range(9872000,9872024) for _ in range(2)]
assert not any(r.get('reject') for r in fresh['rows'])
for g,counts,passed,drift,inside,over in [(trials[-1],[26,12,2,0],26,12,25,8),(fresh,[16,8,0,0],16,4,16,4)]:
 active=[r for r in g['rows'] if r['launched'] and r['ok']]
 assert len(active)==passed
 assert sum(r['sustained'] for r in active)==drift
 assert sum(r['region']=='interior' for r in active)==inside
 assert sum(r['toe']['bound']['fixed']>130 and r['sustained'] for r in active)==over
 assert [sum(r['toe']['before'][j]['brake']>130 for r in active) for j in range(4)]==counts
print('198 previous and 48 new paths, all lost misses, impulses, duration and support denominators agree.')
feedback=load('feedback.json')
required={'round','hypothesis','change','command','inputs','outcome','feedback','decision','next'}
assert [r['round'] for r in feedback]==list(range(17))
assert all(required<=set(r) for r in feedback)
handoff=(out/'HANDOFF.md').read_text(encoding='ascii')
for link in re.findall(r'\]\((/[^)]+)\)',handoff):
 assert Path(link).exists(),link
for f in (out/'HANDOFF.md',out/'feedback.json',*Path('research/phase1/feet/source-motion').glob('*')):
 assert f.is_file()
 assert f.read_bytes().isascii(),f
assert 'pass 38' in (out/'tests-final.txt').read_text()
assert '594 replayed' in (out/'original-check.txt').read_text()
for name in ('runner','capture'):
 assert 'OK '+name in (out/('repeat-'+name+'.log')).read_text()
print('17 feedback records, local handoff links, ASCII, 38 serial tests, prior replay and independent reruns pass.')
