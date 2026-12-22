import csv,json,gzip,sys
from pathlib import Path
o=Path(__file__).resolve().parent
r=lambda p: json.loads((o/p).read_text())
cases=list(csv.DictReader(open(o/'chronology.csv')))
for name in sorted({q['case'] for q in cases if 'post-' in q['case'] or q['case'].startswith('oblique-centred')}):
 print(name)
 dd=[]
 for n in [1,2,4,8,16,32]:
  x=[q for q in cases if q['case']==name and int(q['splits'])==n]
  dd.append((n,len(x),[(h['actor'],round(float(h['time_s'])*1000,8),'{:.4g}'.format(float(h['normal_Ns'])),'{:.3g}'.format(float(h['max_clear_m'])),h['role']) for h in x[-3:]]))
 print(' | '.join(str(x) for x in dd if x[0]==1 or x[1]!=dd[0][1]))
for row in cases:
 if float(row['fraction'])>0 and row['role'] not in ('induced','swing') and float(row['max_clear_m'])<=1e-13:print('tiny',row['case'],row['splits'],row['actor'],row['max_clear_m'],row['normal_Ns'])
for q in json.load(gzip.open(o/'named.json.gz')):
 if q['name']=='exact1176': print('1176',[(s['lo'],s['hi'],s['privateEnd']) for s in q['steps']])
for family in ['dev','fresh','external']:
 q=r('verified-'+family+'.json')
 a=q['splits'];x=a['by']
 print(family,a['runs'],'faults',[s['guard'] for s in x],'diff',[s['diff'] for s in x],'max',a['worst'],'sym',len(a['symmetries']),'dv,dx',max(s['dv'] for s in x),max(s['dx'] for s in x))
 if family=='fresh':
  for k in sorted(set(t.split('-')[0] for t in q['trials'])):
   print(k,[(n.split('-')[-1],''.join(x[0] for x in data['events']),round(data['b']['velocity']['x'],4)) for n,data in q['trials'].items() if n.startswith(k)][:2])
for f in ['fixed','oblique','ceiling','pressure']:
 a=r('final-'+f+'-split.json');x=a['by']
 print(f,a['runs'],'guard',[s['guard'] for s in x],'diff',[s['diff'] for s in x],'max',a['worst'],'sym',len(a['symmetries']),'dv,dx',max(s['dv'] for s in x),max(s['dx'] for s in x))
for q in r('minimal.json')[:3]:
 t=q['trials'][0]
 print(q['name'],'dK',t['instantDK'],t['realizedHorizontalDK'],'axis',[(p['id'],p['initialRadius'],p['desiredRadius'],p['normalResidual']) for p in t['moments']])
print('angle',[(k,v['fail'],v['maxError']) for k,v in r('direct-angle.json')['kinds'].items()])
a=r('direct-impact.json')
print('900',a['failures'],a['errors'])
print('stage', {k:(x['fails'],{m:round(q['value'],13) for m,q in x['worst'].items()}) for k,x in r('direct-stage.json')['results'].items()})
print('ideal', {k:x for k,x in r('ideal-default.json')['panel'].items() if k!='rowsData'})
