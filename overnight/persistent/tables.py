from pathlib import Path
import json,tarfile
o=Path(__file__).parent
c=o.parent/'compression'
def read(p):return json.loads(p.read_text())
def share(d,keys):return [d.get(k) for k in keys]
d=read(c/'negative-1176.json')
print('1176 input',d['hash'],'gaps',[share(l,['id','gap','Jn','u0']) for l in d['loads']],'end',d['endGap'])
for f in ['pressure','ceiling','oblique']:
 for arm in ['reference','solver','caller','both']:
  p=c/'caller'/(f+'-'+arm+'.json')
  if not p.exists():continue
  a=read(p)
  print(f,arm,{k:a[k] for k in ('attempts','finite','guard','open','max','dupes')})
groups=read(o/'final-audit-1.json')['cases']
cf=read(o/'final-fixed-split.json')['important']
for row in cf:
 t=row['trials'][0]
 if row['name'] in ('passiveLoose','opposed','tangent','wide','receding','solo','separating','late','miss','dragAway','return900','airHigh','airLow','collapse','third','short','long','dragReturn','pinch','rolling','frame','tangentPost','beforeLine','afterLine'):
  print(row['name'],t['groups'],''.join(h[0]+h[1][0] for h in t['events']),','.join(f'{h[2]*1000:.6f}' for h in t['events']),t.get('exit'),','.join(f'{v:.8g}' for v in t['b']['velocity'].values()))
for row in read(o/'witnesses.json')[-2:]:
 print(row['name'],'first',[(e['time']*1e6,e['order'],[(a[0],a[1]*1000) for a in e['near']]) for e in row['contact'][:3]])
history={}
if (o/'development.tar.xz').exists():
 with tarfile.open(o/'development.tar.xz','r|xz') as tar:
  for member in tar:
   if member.name.endswith('-dev.json'):
    history[member.name]=json.load(tar.extractfile(member))
for p in ['r19','r21','r22','r23','r24','r25','verified']:
 path=o/(p+'-dev.json')
 if path.exists() or path.name in history:
  q=read(path) if path.exists() else history[path.name]
  rates=q['splits']['names']
  print(p,'dev',[(t[0],t[1]) for t in rates if '9873001' in t[0]])
for f in ['fixed','pressure','ceiling','oblique']:
 task=read(o/('final-'+f+'-split.json'))
 print(f,[(q['n'],q['diff'],q['actors'],q['exits'],q['max']) for q in task['by']])
for arm in ['dev','fresh','external']:
 a=read(o/('verified-'+arm+'.json'))
 if arm=='fresh':
  for pre in ['reference','both']:assert a['inputHash']==read(o/(pre+'-fresh.json'))['inputHash']
  for name in ['oblique','third','stationary','active','post','pursuit','jitter','line']:
   x=[q for key,q in a['trials'].items() if key.startswith(name+'-')]
   print(name,[(ii,sum(len(h['events']) for h in x[ii::2]),sum(len(h['frames']) for h in x[ii::2]),sum(1 for h in x[ii::2] if h.get('exit'))) for ii in range(2)])
print('sustained',[(t,a,q['passiveRepeats']) for t,info in read(o/'live-compare.json').items() for a,q in info.items()])
print('trigger repeats')
for q in read(o/'split-changes.json'):
 if q['n'] in [1,2,4,8] and not 'post' in q['name']:print(q['name'],q['n'],len(q['rows']),[(t[0],t[2],[(round(e[1],5),round(e[2]*1e15,3)) for e in t[3]]) for t in q['rows'][-2:]])
