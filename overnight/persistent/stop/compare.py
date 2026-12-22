# Summarize frozen observers and expose all changed counts. Units are SI.
import gzip,math,json,collections,os,hashlib
from pathlib import Path
o=Path(__file__).resolve().parent
def read(name,d=o):
 p=d/(name+'.json')
 return json.loads(p.read_bytes()) if p.exists() else gz(name,d)
def gz(name,d=o):return json.loads(gzip.decompress((d/(name+'.json.gz')).read_bytes()))
def short(e):return [e['t'],[[c['who'],c['gap'],c['u'],c['out'],c['jn'],c['cause']] for c in e['list']]]
def maximum(line,k):return max(q.get(k,0) for q in line)
def summary(q):
 return dict(starts=q['names'],runs=q['variants'],peak=maximum(q['slots'],'maxGroups'),faults=q['faults'],sym=len(q['sym']),
  deltaX=maximum(q['slots'],'x'),deltaV=maximum(q['slots'],'v'),deltaSpin=maximum(q['slots'],'spin'),deltaT=maximum(q['slots'],'dt'),
  changed=len(q['temporal']),changesByCut=[t['changed'] for t in q['slots']],changeStarts=sorted(set(t[0] for t in q['temporal'])),
  bad=len(q['bad']),exit=sum(q['exit'] for q in q['slots']),fingerprint=q['inputs'])
out={}
for tag in ['verified-fresh','candidate-dev','candidate-fixed','candidate-external','candidate-fresh']:
 data=read('validation-'+tag);row=summary(data);out[tag]=row
 print(tag,'delta(x,v,w,t)',*(row[k] for k in ['deltaX','deltaV','deltaSpin','deltaT']),'count changes',row['changesByCut'],'starts',len(row['changeStarts']),'guards',len(row['faults']),'peak',row['peak'])
 assert row['sym']==0
assert out['verified-fresh']['fingerprint']==out['candidate-fresh']['fingerprint']
x=gz('validation-verified-fresh')['results'];y=gz('validation-candidate-fresh')['results']
changes=[]
for a,b in zip(x,y):
 assert a['name']==b['name'] and a['hash']==b['hash']
 p=a['trials'][0]['a'];q=b['trials'][0]['a']
 def delta(k):return math.dist(list(p['b'][k].values()),list(q['b'][k].values()))
 if p['hash']!=q['hash']:changes.append([a['name'],delta('position'),delta('velocity'),len(p['events']),len(q['events'])])
out['uncutChanges']=changes
print('fresh changed first paths',len(changes),'largest speed change',max(changes,key=lambda z:z[2]))
w=gz('witness')
h=w['angled-9887016-0'];out['angleInput']=h['args']
print('angle',h['args'][0],h['args'][3])
out['timeline']={}
for key,item in w.items():
 cuts=[]
 for t in item['items']:
  q=t['obs'];a=q['a']
  times=[e['t'] for e in q['events']]
  gap=min([y-x for x,y in zip(times,times[1:])],default=None)
  p=[]
  for packet in q['loads']:
   for i,c in enumerate(packet['list']):
    samples=[[d['j'],d['jn'],d['gap']] for d in packet['path'] if d['k']==i]
    if not samples or c['jn']==0:continue
    p.append(dict(t=packet['t'],h=packet['h'],who=c['who'],initial=c['gap'],rate=c['entrySpeed'],samples=samples))
  opened=[b for b in p if max((d[2] for d in b['samples']),default=0)>0]
  cuts.append(dict(n=t['n'],groups=a['groups'],fault=a.get('fault'),exit=a.get('exit'),frames=a.get('frames'),events=[short(e) for e in q['events']],stops=[s['t'] for s in q['stops']],times=times,minInterval=gap,positive=opened,loadCount=len(p),onsets=q['onsets']))
 out['timeline'][key]=cuts
 print(key,[z['groups'] for z in cuts], 'times(ms)',[round(u*1e3,9) for u in cuts[0]['times']][:15],'min dt',cuts[0]['minInterval'])
 if key=='angled-9887016-0':
  print('opened first',cuts[0]['positive'][:2])
  for t in cuts:print('cut',t['n'],'loads',t['loadCount'],'positive',len(t['positive']),'last',[(round(s*1e3,9),'/'.join(x[0] for x in cs)) for s,cs in t['events'][-7:]])
 elif key in ['pressure-third-4-2-30','9871850/1/weak/false-42']:
  for t in cuts:
   if t['n'] not in (1,2,16):continue
   print(t['n'],[(round(s*1000,11),'/'.join(x[0] for x in cs)) for s,cs in t['events'][-5:]])
# The measured partner has the same sweep with precisely 2 mm more travel.
q=w['angled-9887016-1']['args']
assert q[:3]==h['args'][:3] and q[3]['start']==h['args'][3]['start'] and q[3]['end']==h['args'][3]['end']
# Motor differences, including frame overlap beyond the 2 mm stock allowance.
out['motor']={}
for arm in ['verified','candidate']:
 m=read('motor-'+arm);long=gz('motor-'+arm)
 modes={}
 for q in long['trials']:
  if q['reverse'] or q['s']==-1:continue
  name=str(q['seed'])+('-bypass' if q['clear'] else '-press')
  times=[z[2] for z in q['events']]
  run=collections.Counter((int(t*120),name) for t in times)
  pairs=[(a,b) for a,b in zip(q['events'],q['events'][1:]) if a[0]==b[0]]
  events=len(q['events'])
  deep=[f for f in q['frames'] if min(z[3] for z in f[2])<-.002-1e-10]
  approaching=[f for f in q['frames'] if f[3]>.640001 and f[4]>0]
  info={k:q[k] for k in ['step','speed','min','minGap','atGap','peak','signedClose','largestSpeed','maxOffset','until','maxTick']}
  info.update(events=events,first=times[0] if times else None,last=times[-1] if times else None,
     strikes=sum(a[1]=='strike' for a in q['events']),atSpeed=approaching[-1][4] if approaching else None,
     samePlayerPairs=len(pairs),clearGaps=deep)
  modes[name]=info
  if q['seed']==9887500:print('motor',arm,name,events,q['minGap'],q['maxTick'],len(deep),'first last',info['first'],info['last'],'same',len(pairs))
 out['motor'][arm]=dict(cases=modes,source=m['source'],symDiff=sum(not q['same'] for q in m['sym']),maxX=maximum(m['sym'],'x'),maxV=maximum(m['sym'],'v'),orders=sum(not q['sequence'] for q in m['sym']),errors=m['faults'])
 print(arm,'motor symmetry',out['motor'][arm]['symDiff'],out['motor'][arm]['maxX'],out['motor'][arm]['maxV'])
assert out['motor']['verified']['source']==out['motor']['candidate']['source']
out['live']={}
for tag in ['stock','r9','9887900','9887901']:
 a=read('live-candidate-'+tag+'-32')
 t=dict(raw=a['matchHits'],onsets=a['summary']['all']['onsets'],peak=a['summary']['peak']['raw'],hash=a['sampleHash'],checked=a['checked'])
 if tag in ('stock','r9'):
  p=read('live-verified-'+tag+'-32',o.parent)
  assert a['preHash']==p['preHash'] and a['summary']['starts']['1158']==p['summary']['starts']['1158']
  t.update(parent=p['matchHits'],parentOnsets=p['summary']['all']['onsets'],matches=a['entryMatches'],sameSample=a['sampleHash']==p['sampleHash'])
  for version,folder in [('verified',o.parent),('candidate',o)]:
   v=gz('live-'+version+'-'+tag+'-32',folder)['result']
   t[version+'Sequence']=[[e['player'],e['kind'],e['time']] for e in v['hits']]
  print('match',tag,t['parent'],t['raw'],t['sameSample'])
 out['live'][tag]=t
out['pairedGap']=w['exact1176']['items'][0]['obs']['segs']
print('1176 segments',out['pairedGap'][-3:])
out['cost']={}
for name in ['natural','loose','pinches']:
 if not (o/'cost-candidate.json').exists():continue
 a,b=[read('cost-'+arm)[name] for arm in ['verified','candidate']]
 assert a['input']==b['input']
 out['cost'][name]=[a['median'],b['median'],b['median']/a['median']]
 print('cost',name,*out['cost'][name])
(o/'comparison.json').write_text(json.dumps(out,indent=1)+'\n')
