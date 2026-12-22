"""Verify the signed source, saved browser facts and compact public receipts, without launching a browser."""
from pathlib import Path
from hashlib import sha256
from html.parser import HTMLParser
from statistics import median
import base64, gzip, json, os, re, subprocess, sys
d=Path(__file__).resolve().parent
e=d/'evidence'
read=lambda file:json.loads((d/file).read_text())
load=lambda file:read('evidence/'+file)
sha=lambda p:sha256(p.read_bytes()).hexdigest()
page=d/'Play the duel.html'
b=load('browser/browser.json')
proof=load('proof.json')
freeze=load('freeze.json')
patch=read('patch-audit.json')
entries=read('feedback.json')
assert len(entries)>=4 and [r['round'] for r in entries]==list(range(1,len(entries)+1))
assert all(all(r[k] for k in ['hypothesis','change','command','inputs','outcome','source','feedback','decision','next']) for r in entries)
assert all(patch[k] for k in ['originalIndexUnchanged','strictForwardReverse','identicalSourceTrees','identicalFileBytes'])
assert not patch['incrementTouchesGame']
assert patch['frozenTree']==load('stock-union.json')['tree']
assert patch['base']==freeze['base']==subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
assert not subprocess.check_output(['git','diff','--cached','--name-only'])
for key,row in patch['patches'].items():
 assert sha(d/key)==row['sha256'] and (d/key).stat().st_size==row['bytes']
for p,h in patch['fileDigests'].items():assert sha(Path(p))==h,p
for p,h in freeze['sha256'].items():
 f=d/p if p==page.name else d.parent/p.split('.')[0]/p if p.endswith('.patch') else Path(p)
 assert sha(f)==h,p
assert sorted(d.rglob('*.html'))==[page]
assert sha(page)==b['file'] and b['unchanged']
class Elements(HTMLParser):
 def __init__(self):
  super().__init__();self.ids=set();self.scripts=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  assert not set(a).intersection({'href','src','poster','action','srcset'})
  if 'id' in a:
   assert a['id'] not in self.ids
   self.ids.add(a['id'])
  if tag=='script': self.scripts.append(a)
html=page.read_text('ascii')
parser=Elements();parser.feed(html)
assert parser.scripts==[{'type':'module'}]
assert all(s in html for s in ["connect-src 'none'","default-src 'none'",'mocap.cs.cmu.edu','EIA-0196217','meshoptimizer','three'])
assert not any(s in html for s in ['/Users/','.jsonl.gz','__LIVE_MOTION__','UNEXPECTED_CLI_DEPENDENCY','__vite-browser-external'])
assert html.count(base64.b64encode(Path('public/motion/actions.bin').read_bytes()).decode())==1
assert html.count('Permission is hereby granted')>=2
assert b['requests']==['file:'] and not b['errors'] and not b['failures']
assert b['isolated'] and b['profileRemoved'] and b['labClosed'] and b['offline']
assert 'Metal' in b['scene']['device'] and 'Apple' in b['gpu']['renderer'] and b['gpu']['webgl'].startswith('enabled')
assert b['guard']['cpu']<b['guard']['budget']<=30 and b['guard']['peakRssMiB']<2304
assert b['guard']['peakLoad']<=b['guard']['maxLoad'] and b['ms']<28000
assert b['scene']['balls']==1 and [a['bones'] for a in b['scene']['actors']]==[22,22]
assert b['scene']['opening']['state']=='paused' and not b['idle']['draws'] and not b['idle']['delta']
assert b['drag']['run']==0 and b['drag']['dirty']=='true'
assert b['narrow']['scroll']==b['narrow']['width']==390 and b['desktop']['width']==b['desktop']['scroll']==1200
assert set(b['seen'])==set(proof) and len(b['releases'])==17
assert b['limit']['time']==proof['residual']['until'] and b['limit']['stepDisabled']
assert all(v['after']['locked'] and v['after']['time']==0 for v in b['releases'])
assert [x['view'] for x in b['compare']]==['trial','base','trial','base','trial']
assert [x['time'] for x in b['compare'][:3]]==[.67]*3
assert b['markers']==16 and b['frameSteps']==[61/120,.5]
assert all(abs(r['end']['time']/float(r['speed'])-r['ms']/1000)<.15 for r in b['playback'])
for r in b['cases']:
 ref=proof[r['key']]
 assert r['prefix']==ref['prefix'] and r['input']==ref['input'] and r['last']==ref['until']
 assert r['skin']==ref['skin'] or r['skinError']<1e-4
 assert r['time']<=r['last'] and r['maxCue']<=r['last']
 assert r['stop']==ref['stop']
 if ref['stop'] is not None:
  assert 'No result' in r['verdict'] and r['last']<r['stop'] and ref['first'] is None
 assert all(h[3]<=r['last'] for h in r['events'])
assert len(b['geometry'])==12 and all(r['ballM']==r['rootM']==0 and r['worldMm']<1e-4 and r['marginPx']>0 for r in b['geometry'])
assert len(b['stills'])==5 and all((e/'browser'/(s+'.jpg')).stat().st_size>10000 for s in b['stills'])
g=load('browser/guide.json')
assert g==b['guide'] and g['ok'] and g['closed'] and g['unchanged'] and g['distinct']==3 and g['protocols']==['file:']
assert all(r['seek']['paused'] and r['native']['time']>r['seek']['time'] and r['end']['ended'] and r['replay']['time']<1 for r in g['rows'])
assert len([v for v in g['decoders'] if v['value']=='VideoToolboxVideoDecoder'])==3
archive=load('archive-rebuild.json')
assert len(archive)==10 and all(r['same'] for r in archive.values())
assert len(load('corrected/controls.json'))==58 and len(load('corrected/probe.json'))==52
assert 'Verified the unmodified' in (e/'rebuild-prior.txt').read_text()
assert '58 controls rebuilt byte for byte' in (e/'reproduce.txt').read_text()
assert load('geometry.json')==load('geometry-final.json')
geo=load('geometry-final.json')
def visibility(name):
 return min(v['visible'] for case in geo['rows'] for ev in case['events'] for k,v in ev['views'].items() if k.startswith(name+'/'))
assert visibility('match')==21 and visibility('high')==13
runs=[json.loads((e/name).read_text().split('\n',1)[1]) for name in ['engine-final.txt','holdout.txt']]
assert [(r['cases'],r['clean'],r['stopped']) for r in runs]==[(14,10,4),(16,12,4)]
assert {r['input']['seed'] for r in runs[1]['rows']}==set(freeze['holdout'])
assert load('edges.json')['count']==112
samples=[json.loads(s) for s in gzip.open(e/'chronology.jsonl.gz','rt')]
assert [r['key'] for r in samples]==list(proof)
bykey={r['key']:r for r in samples}
for r in samples:
 assert r['lastShown']==proof[r['key']]['until']
 assert all(s['t']<=r['lastShown'] for s in r['samples'])
 assert all(p['config']['openAt']==0 for p in r['players'])
assert bykey['half']['players'][1]['exit']['reason']=='too late'
assert bykey['original']['players'][1]['launch']==.15 and bykey['original']['players'][0]['launch']==.2
for name in ['offset','half','stride']:
 r=bykey[name]
 assert r['start']==bykey['original']['start'] and r['players'][0]['config']==bykey['original']['players'][0]['config']
 assert r['changes']['A']['pose'] is None and r['changes']['A']['sight']==16 and r['changes']['ball']==83
assert bykey['offset']['changes']['B']['sight']==2
assert bykey['noTouch']['hits']==[] and all(p['launch'] is None for p in bykey['noTouch']['players'])
assert bykey['miss']['players'][1]['launch'] is not None and bykey['miss']['players'][1]['near']['gap']>.66
for key in ['residual','residualLeft']:
 r=bykey[key]
 assert r['diagnostic']['excludedCount']==1 and r['hits'][0]['time']==r['lastShown']<r['fault']['time']
 assert r['fault']['time']==min(r['diagnostic'][k]['time'] for k in ['chord','refinement'])
 assert all(p['near'] is None and p['leg'] is None for p in r['players'])
readback=load('readback.json')
assert all(s['preTouchSightSame'] for s in readback['solo'])
for file,count in [('suite.txt',79),('physics.txt',15)]:
 s=(e/file).read_text()
 assert f'pass {count}\n' in s and 'fail 0\n' in s and 'skipped 0\n' in s
costs=[r['compute'] for r in b['releases']]
summary=dict(file=page.name,bytes=page.stat().st_size,sha256=sha(page),tests=94,rounds=len(entries),
    matchedPhysics=len(b['cases']),exactShoeSets=sum(r['exact'] for r in b['cases']),
    maxReadingDelta=max(r.get('skinError',0) for r in b['cases']),
    maxLandmarkMm=max(r['worldMm'] for r in b['geometry']),landmarks=sum(r['points'] for r in b['geometry']),
    minBallMarginPx=min(r['marginPx'] for r in b['geometry']),computeMs=[min(costs),median(costs),max(costs)],
    guard=b['guard'],nativeGuideSources=g['distinct'],archivedExports=len(archive),
    originalDistinct=load('stock-union.json')['distinctRawCaptures'],unchangedSoloSamples=sum(s['unchanged'] for s in readback['solo']),
    withheld={k:runs[1][k] for k in ['cases','poses','splits','clean','stopped']},
    patches=patch['patches'],tree=patch['finalTree'])
if '--save' in sys.argv:
 with (e/'summary.json').open('x') as f: print(json.dumps(summary,indent=2),file=f)
else: assert summary==load('summary.json')
print(json.dumps(summary,indent=2))
