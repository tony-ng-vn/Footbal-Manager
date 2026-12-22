"""Rebuild descriptive receipts using the saved observations. Fail if a blocker has been hidden."""
import json,math,hashlib,gzip,re
from collections import Counter
from pathlib import Path
O=Path(__file__).resolve().parent
C=O/'caller'
arms=['reference','solver','caller','both']
def read(p):return json.loads(p.read_text())
def get(k):return read(C/(k+'.json'))
def check(t):assert t
def digest(blob):return hashlib.sha256(blob).hexdigest()
def filechecks(rel):
 lines=(O/rel).read_text().splitlines()
 for line in lines:
  h,p=line.split('  ',1)
  assert digest((O/p).read_bytes())==h,p
 return len(lines)
files={k:filechecks(k)for k in ['solver-freeze.sha256','solver-validation.sha256','caller/freeze.sha256']}
pin=read(O/'PATCHES.json')
def hashes(arm,a):
 b=pin['arms'][arm]['files']
 assert a['hashes']=={'solver':b['src/small-match/rules/compression.ts'],'caller':b['src/small-match/rules/contact.ts']}
for a in pin['arms'].values():
 assert digest((O/a['file']).read_bytes() if a['file'] else b'')==a['sha256']
assert (O/'compression.patch').read_bytes()==(O/'compression-only.patch').read_bytes()+(O/'caller-only.patch').read_bytes()
stress=read(O/'frozen-stress.json');angles=read(O/'frozen-angles.json')
assert not stress['failures'] and stress['counts']['n']==900
assert sum(x['n'] for x in angles['kinds'].values())==600 and not sum(x['fail']for x in angles['kinds'].values())
assert max(stress['errors'].values())<1e-5
assert stress['errors']['mirror']==stress['errors']['reorder']==stress['errors']['excess']==0
safety=read(O/'independent.json');assert safety['n']==21 and max(safety['maxima'].values())<1e-7
referenceInputs=get('tapes/burst-starts')
assert referenceInputs['pin']==pin['base']
preserved=read(O/'negative-1176.json')
assert preserved['minGap']>0
entries={x['source']+str(x['step']):x['inputHash']for x in referenceInputs['saved']}
entries['negative1176']=preserved['hash']
ordinary={}
for seed in [9866400,9866401,9866900,9866901,9866950]:
 fileset=[C/('ordinary-'+arm)for arm in arms] if seed==9866950 else [O/(s+'-'+str(seed))for s in ['stock','work']]
 runs=[]
 for name in fileset:
  a=read(name.with_suffix('.json'));b=read(name.with_name(name.name+'-plain.json'))
  assert all(a[k]==b[k]for k in ['config','sampleHash','events'])
  assert a['seed']==seed and a['summary']['finiteSteps']==1440
  runs.append(a)
 for f in ['config','sampleHash','events']:assert len({x[f]for x in runs})==1
 s=runs[0]['summary']
 assert s['joint']==0 and s['all']['raw']==runs[0]['matchHits']
 ordinary[seed]={k:runs[0][k] for k in ['config','sampleHash','events','direction','teams','swapProfiles']}
 ordinary[seed].update(arms=len(fileset),finite=s['finiteSteps'],all=s['all'],peak=s['peak']['raw'],coupled=s['joint'])
histories={}
for tag in ['stock','r9']:
 dst=histories[tag]={}
 per=[]
 for arm in arms:
  name=tag+'-'+arm
  a=get('dev-'+name);hashes(arm,a)
  assert a['summary']['starts']['1158']==entries[tag+'1158']
  meta=read(C/'paths'/(name+'.meta'))
  raw=gzip.decompress((C/'paths'/(name+'.json.gz')).read_bytes())
  archive=json.loads(raw)
  assert digest(raw)==meta['archiveSHA256'] and meta['matched32']
  assert meta['sampleHash']==a['sampleHash'] and meta['groupHash']==a['summary']['groupHash']
  assert len(archive['archive'])==72 and len(archive['frames'])==13
  assert a['summary']['finiteSteps']==72 and a['summary']['playback']==(11 if tag=='r9' else 0)
  assert archive['archive'][0]['inputHash']==entries[tag+'1158']
  assert (archive['archive'][2]['inputHash']==entries[tag+'1160'])==(tag=='stock')
  if arm=='reference':
   assert a['matchedLedger']==(9 if tag=='stock' else 19)
   if tag=='r9':
    recorded=next(x['inputs'] for x in referenceInputs['saved'] if x['source']=='r9'and x['step']==1160)
    actual=archive['archive'][2]['inputs']
    assert [i for i,(x,y)in enumerate(zip(recorded,actual)) if x!=y]==[0]
  if tag=='r9' and arm=='solver':assert a['input1176']==preserved['hash']
  g=a['groups'];h=[z for q in g for z in q['loads']];s=a['summary']
  assert all(b['t']>q['t']for q,b in zip(g,g[1:]))
  assert len(set((x['id'],x['time'])for x in h))==len(h)==s['all']['raw']==a['matchHits']
  assert s['all']['onsets']+s['all']['sustained']==len(h)
  assert not any(s[k] for k in ['zeroPassive','belowEvent'])
  assert s['peak']['raw']==max(sum(0<=z['time']-x['time']<.1-1e-12 for z in h)for x in h)
  assert s['support']['noPhysicalRoot']==0
  assert all(z['Jn']>0 for z in h)
  if arm in ['caller','both']:assert all(z['trigger']or z['gap']<=1.0001e-9 for z in h)
  if arm in ['solver','both']:assert max(s['errors'].values())<1e-5
  counts=Counter(x['step']for x in h);per.append(counts)
  dst[arm]={'input1158':s['starts']['1158'],'input1160':s['starts']['1160'],'sampleHash':a['sampleHash'],
    'all':s['all'],'peak':s['peak'],'finite':s['finiteSteps'],'unused':s['zeroPassive'],'joint':s['joint'],
    'support':s['support'],'byStep':counts,'impulseWorkJ':s['dK'],'maxError':max(s['errors'].values())}
 assert len({dst[arm]['input1160']for arm in arms})==1
 delta={k:per[3][k]-per[0][k]for k in set(per[0])|set(per[3])if per[3][k]!=per[0][k]}
 assert delta==({1160:19,1165:-2}if tag=='stock'else {1161:1,1176:1,1177:-1})
 dst['deltaRawByStep']=delta
replay=[json.loads(line) for line in (C/'paths/replay.jsonl').read_text().splitlines()]
assert len(replay)==8 and sum(t['substeps'] for t in replay if t['allInputsAndOutputsMatched'])==576
panels={}
for tag in ['anchors','dev','fresh']:
 out=panels[tag]={};inputs=None
 for arm in arms:
  a=get(tag+'-'+arm);hashes(arm,a)
  s=a['summary'];rows=a['results']
  by={r['name']:r['input']for r in rows}
  if inputs is None:inputs=by
  assert by==inputs and len(rows)==len(by)==(23 if tag=='anchors' else 160)
  assert not a['failures'] and s['finite']==s['attempts']==len(rows)*4
  assert s['symmetryErrors']==s['duplicates']==s['noRoot']==s['exceptions']==0
  if arm in ['solver','both']:assert not s['physicalErrors']
  if arm in ['caller','both']:assert not s['open']
  if tag=='anchors':
   for k in ['stock1158','r91158','stock1160','r91160','negative1176']:assert by[k]==entries[k]
   r=a['detail']
   for key in ['free','miss','separating']:assert r[key]['raw']==0
   for key in ['tangent','receding']:
    assert r[key]['zero']==1 and r[key]['raw']==1
    assert r[key]['first']['x']>0
    if arm in ['solver','both']:assert abs(r['solo']['first']['x']-r[key]['first']['x'])<1e-9
    else:assert r['solo']['first']['x']-r[key]['first']['x']>.8
   assert r['opposed']['raw']==2 and r['frame']['wall']>=1 and r['frame']['frame']>=1
   assert r['late']['raw']==(2 if arm in ['solver','both'] else 1)
   if arm in ['caller','both']:
    seq=lambda k:[(x[0],x[1])for x in r[k]['contacts']]
    assert seq('short')==[('A','strike'),('B','touch')]
    assert seq('long')==seq('short')+[('A','touch')]
    assert seq('negative1176')==[('home-10','touch'),('away-8','touch')]
    assert r['long']['contacts'][2][2]-r['long']['contacts'][1][2]>.12
    assert r['long']['spent']==r['short']['spent']==1
    assert r['frame']['wall']==2 and all(abs(x['fixed']['x'])>.5 for x in r['frame']['groups'] if 'fixed'in x)
    assert r['frame']['raw']==4 and r['frame']['onsets']==2
   if arm=='both':
    assert all(r[k]['first']['y']>0 for k in ['pinch','rolling','striking']) and r['lateral']['first']['x']>0
    assert r['rolling']['final']['y']>r['pinch']['final']['y']
  def summarize(sub):
   return {'num':len(sub),**{k:sum(r[k]for r in sub)for k in ['raw','onsets','sustained','afterGap','zero','open','repeat']},
       'at24':sum(r['groups']==24 for r in sub)}
  out[arm]={**summarize(rows),'summary':s}
  if tag!='anchors':
   out[arm]['families']={key:summarize([r for r in rows if r['name'].endswith('-'+key)]) for key in ['early','later','pin','stock1160','r91160']}
   if arm in ['caller','both']:
    assert out[arm]['families']['early']['raw']==64 and out[arm]['families']['later']['raw']==96
    assert all(r['groups']==r['raw']==(2 if r['name'].endswith('-early')else 3)for r in rows if r['name'].endswith(('-early','-later')))
 if tag!='anchors':
  assert out['reference']['onsets']==out['both']['onsets']
  assert out['both']['raw']-out['reference']['raw']==out['both']['sustained']-out['reference']['sustained']
pressure={}
for key in ['ceiling','oblique','pressure','limit']:
 out=pressure[key]={};ref=None
 for arm in arms:
  a=get(key+'-'+arm);hashes(arm,a)
  rows=a.get('rows',a.get('cases'))
  stamps=[t['entry']for t in rows]
  if ref is None:ref=stamps
  assert ref==stamps
  assert not any(t['dupes'] for t in rows)
  failed=[t for t in rows if t.get('fault')or isinstance(t.get('err'),str)]
  if arm in ['caller','both']:assert not any(t['open']for t in rows)
  if arm in ['caller','both'] and key=='pressure':
   assert len(failed)==41 and sum(r['style']=='two'for r in failed)==17
   assert sum(r['style']=='two' and not r.get('fault')and r['groups']==24 for r in rows)==13
  else:assert not failed
  out[arm]={'attempted':len(rows),'guard':len(failed),'maxGroups':max(r['groups'] for r in rows),
    'at24IncludingFailed':sum(t['groups']==24 for t in rows),'noRoot':sum(t['noRoot']for t in rows),
    'openCases':sum(t['open']>0 for t in rows),'completedRaw':sum(t['raw']for t in rows if t not in failed)}
assert all(t['min']>0 and t['unreached']for t in get('refine'))
witness={}
for arm in arms:
 data=get('incidents-'+arm)
 witness[arm]={}
 for style,row in data.items():
  hashes(arm,row)
  s=row['summary'];g=row['groups'];n=row['nextHit']
  assert len(row['equivalents'])==4
  assert all(t['number']==j+1 and t['accepted']for j,t in enumerate(g))
  assert all(t['time']>u['time']for u,t in zip(g,g[1:]))
  if arm in ['caller','both']:
   assert len(g)==24 and n['number']==25 and n['time']>g[-1]['time'] and n['remaining']>0
   assert n['trigger'][0]['root']['integrated']<1
   assert s['upcoming']==(['A']if style=='two'else ['C'])
   assert s['firstJoint']==(None if style=='two' else 24)
  else:assert n is None
  witness[arm][style]=s
assert get('incidents-both')['two']['groups']==get('incidents-caller')['two']['groups']
regressions={}
for arm,n in zip(arms,[81,90,83,92]):
 f=(O if arm=='solver'else C)/('regression-'+arm+'.log')
 t=f.read_text()
 assert f'pass {n}\n'in t and 'fail 0\n'in t and 'skipped 0\n'in t
 regressions[arm]=n
assert 'diagnostics 0' in (C/'types-both.log').read_text()
answer={'status':'HOLD','base':pin['base'],'manifests':files,'regressions':regressions,'solver':{'frozen':stress['counts'],'maxima':stress['errors'],'analytic21':safety['maxima']},'prefixes':ordinary,
 'history':histories,'panels':panels,'pressure':pressure,'guardWitness':witness}
print(json.dumps(answer,indent=2))
