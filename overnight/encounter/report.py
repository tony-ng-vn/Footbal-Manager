"""Derive reproducible tables from sealed rows. Never change a simulation or statistical gate."""
from pathlib import Path
import json, statistics as stats, csv, collections as c, gzip, io, math, os, sys
out=Path(__file__).resolve().parent
src=out/'frozen'
groups=['validation','broad','return','open']
def store(name,b):
 if '--check' in sys.argv: assert (out/name).read_bytes()==b,name
 else:(out/name).write_bytes(b)
def table(name,rows):
 f=io.StringIO()
 w=csv.DictWriter(f,fieldnames=list(dict.fromkeys(k for r in rows for k in r)),lineterminator='\n')
 w.writeheader()
 w.writerows(rows)
 data=f.getvalue().encode('ascii')
 store(name,gzip.compress(data,mtime=0) if name.endswith('gz') else data)
def hist(a): return dict(c.Counter(a))
def brief(v):
 a=[n for n in v if n!=None]
 return dict(n=len(a),min=min(a),median=stats.median(a),max=max(a)) if a else dict(n=0)
def num(f):return sum(bool(k) for k in f)
def read(g):return list(map(json.loads,gzip.open(src/(g+'.jsonl.gz'))))
def tally(g):return json.loads((src/(g+'.json')).read_text())
def gate(rows,include,test):
 pairs=[rows[i:i+2] for i in range(0,len(rows),2)]
 a=b=0
 gains=[]; losses=[]; n=0
 for pair in pairs:
  assert pair[0]['key']==pair[1]['key']
  if not all(include(r) for r in pair):continue
  n+=1
  u,v=[all(test(r[k]) for r in pair) for k in ('active','fixed')]
  a+=u;b+=v
  if u!=v: (gains if u else losses).append(pair[0]['key'])
 return dict(n=n,current=a,base=b,gains=gains,losses=losses,net=a-b)
def cutoff(v):
 atoms=[t for t in (v['invalid'],v['stop']) if t]
 return min(atoms,key=lambda t:t['time']) if atoms else None
def cause(t): return t.get('cause',t['reason']) if t else ''
def spot(t):return t.get('marker') or ','.join(t.get('feet',[]))
def standalone(v):
 return {k:v.get(k) for k in ('clean','seq','first','second','clears','opportunity','bothReach','clearance','longer')}
def trajectory(rows):
 ev=[e for r in rows for e in r['events']]
 clean=[r for r in rows if r['clean']]
 cuts=[cutoff(v) for v in rows if not v['clean']]
 live=[h for v in clean for h in v['events']]
 credited=[h for h in live if h['credit']]
 players=[r[k] for r in rows for k in ('A','B') if k in r]
 return dict(n=len(rows),clean=len(clean),invalid=num(r['invalid'] for r in rows),stops=num(r['stop'] for r in rows),
   noConclusion=num(not v['clean'] or not v['seq'] for v in rows),noContactClean=num(not r['seq'] for r in clean),
   overlap=num(r['invalid'] and r['stop'] for r in rows),rejected=sum(len(r['rejected']) for r in rows),
   causes=hist(cause(t) for t in cuts),nominal=num(v['nominal']['clean'] for v in rows),
   sub=num(v['sub']['fault'] for v in rows),risk=num(v['risk'] for v in rows),deep=num(v['firstDeep'] for v in rows),
   raw=len(ev),cleanHits=len(live),over2=num(abs(h['gapMm'])>2 for h in ev),zero=num(h['fraction']==0 for h in ev),
   rawRepeat=num(v['repeated'] for v in rows),cleanRepeat=num(v['repeated'] for v in clean),
   rapid=num(v['rapid'] for v in rows),cleanRapid=num(v['rapid'] for v in clean),
   cleanExchange=num(v['second'] for v in clean),through=num(h['through'] for h in live),
   missing=num(h['through']==None for h in live),long=num(h['sustained'] for h in live),
   unsupported=num(h['through']==False for h in live),unknownLong=num(h['sustained']==None for h in live),
   credited=len(credited),warned=num(p['credit'] and p['exitBrake']>130 for p in players),
   brake=brief(p['exitBrake'] for p in players if p['credit']),
   material=brief(h['rig']['contactMm'] for h in credited),longDrift=brief(h['rig']['spanMm'] for h in credited),
   marker=brief(h['rig']['markerErrorMm'] for h in credited),near=brief(h['nearMm'] for h in credited),
   toe=brief(h['toeMm'] for h in credited),heel=brief(h['heelMm'] for h in credited),
   launches=num(p['launch'] for p in players),go=num(p['go'] for p in players),
   attempts=len(players),miss=num(p['miss'] for p in players),statuses=hist(p['status'] for p in players),
   later=num(p['laterAction'] for p in players))
summary={};allruns=[];faults=[];individual=[];impacts=[];byarm=[];comparison=[];gainlog=[];samples=0
for g in groups:
 a=tally(g); rows=read(g); group=[]
 assert len(rows)==a['draws']*2
 for r in rows:
  for arm in a['arms']:
   m=r[arm]; group.append(m)
   tag=dict(group=g,key=r['key'],side=r['side'],arm=arm)
   cut=cutoff(m)
   if cut:
    rec=dict(**tag,reason=cause(cut),method=cut['reason'],surface=spot(cut),k=cut['k'],fraction=cut['fraction'],seconds=cut['time'],
      rawSequence=m['seq'],prefix=''.join(h['who'] for h in m['events'] if h['time']<cut['time']),
      minGapMm=m['minGapMm'],credited=False)
    for k in ['chordFault','firstDeep','risk','stop','original']:
     t=m.get(k)
     if t:rec.update({k+'Time':t['time'],k+'Reason':cause(t),k+'Surface':spot(t)})
    faults.append(rec)
    assert not m['clearance'] and not m['clears'] and not any(h['credit'] for h in m['events'])
   assert bool(cut)!=m['clean']
   for who in ('A','B'):
    if not who in m:continue
    p=m[who]
    samples+=m['stop']['k']+1 if m['stop'] else 240
    assert not p['credit'] or p['launch'] and m['clean']
    assert not p['miss'] or p['noContact'] and p['launch'] and m['clean']
    individual.append(dict(**tag,player=who,**standalone(m),cutoff=cut['time'] if cut else None,reasonCut=cause(cut),
      **{k:v for k,v in p.items() if k not in ('forecast','credit','long')},
      transferCredit=p['credit'],longTransfer=p['long']))
   for i,h in enumerate(m['events']):
    rec=dict(**tag,index=i,clean=m['clean'],cutoff=cut['time'] if cut else None,
      **{('contactLeg' if k=='side' else k):v for k,v in h.items() if type(v) in (int,str,float,bool) or v==None},
      failures='|'.join(h['failures']))
    if h['rig']:rec.update({'rig_'+k:v for k,v in h['rig'].items()})
    for vector in ('entry','exit','foot'):rec.update({vector+'_'+k:v for k,v in h[vector].items()})
    impacts.append(rec)
 assert len(group)==a['runs']
 allruns.extend(group)
 d=summary[g]=trajectory(group)
 d['active']=trajectory([r['active'] for r in rows])
 for arm,x in a['arms'].items():
  vs=[r[arm] for r in rows]
  z=trajectory(vs)
  for key in ['n','clean','invalid','raw','cleanHits','noConclusion']:
   assert z[key]==x[dict(raw='allImpulses',cleanHits='cleanImpulses').get(key,key)]
  rec=dict(group=g,arm=arm,**{k:v for k,v in x.items() if type(v)==int})
  rec.update(cleanThrough=z['through'],cleanUnsupported=z['unsupported'],cleanUnknown=z['missing'],
             cleanSustained=z['long'],cleanUnknownLong=z['unknownLong'],cleanRapid=z['cleanRapid'])
  for who in ('A','B'):
   player=x[who]
   eligible=[m[who] for m in vs if who in m]
   rec.update({who+'_'+k:v for k,v in player.items() if type(v)==int})
   rec.update({who+'_'+k:player['exits'].get(k,0) for k in ['decline','refused','stopped']})
   for key in ['firstDelivery','firstCapture']:
    rec[who+'_'+key+'Median']=brief(p[key] for p in eligible).get('median')
   rec[who+'_cleanMiss']=num(v['miss'] for v in eligible)
   rec[who+'_cleanUnsupportedLaunched']=num(v['clean'] and who in v and v[who]['unsupported'] for v in vs)
  byarm.append(rec)
 if g not in groups[:2]:continue
 valid=lambda r:r['active']['clean'] and r['fixed']['clean']
 both=lambda r:all(r[arm]['A']['launch'] for arm in ['active','fixed'])
 shared=lambda r:valid(r) and all(r[arm]['opportunity'] for arm in ['active','fixed'])
 used=lambda v:v['clearance']
 tests={'main':lambda r:True,'valid':valid,'sharedOpportunity':shared,
   'bothReach':lambda r:valid(r) and all(r[k]['bothReach'] for k in ['active','fixed']),
   'bothLaunched':both,'bothLaunchedAndOpportunity':lambda r:both(r) and shared(r)}
 d['paired']={k:gate(rows,p,used) for k,p in tests.items()}
 for k in ['main','valid','sharedOpportunity','bothReach']: assert d['paired'][k]==a['paired'][k]
 for k,v in a['paired'].items(): d['paired'].setdefault(k,v)
 for key,z in d['paired'].items():
  comparison.append(dict(group=g,comparison=key,**{k:('|'.join(map(str,v)) if isinstance(v,list) else v) for k,v in z.items()}))
 d['fixed']=trajectory([r['fixed'] for r in rows])
 for r in rows:
  p,q=r['active'],r['fixed']
  if p['clearance']==q['clearance']:continue
  gainlog.append(dict(group=g,key=r['key'],side=r['side'],change='gain' if p['clearance'] else 'loss',
    privateTick=p['A']['tick'],privateStatus=p['A']['status'],privateSeq=p['seq'],privateLong=p['longer'],
    privateBrake=p['A']['exitBrake'],privateBGapMm=p['B']['postMm'],fixedTick=q['A']['tick'],fixedStatus=q['A']['status'],
    fixedSeq=q['seq'],fixedSoloGapMm=r['fixedSolo']['A']['minMm'],fixedCut=cause(cutoff(q)),
    fixedCutTime=cutoff(q)['time'] if cutoff(q) else None))
summary['overall']=trajectory(allruns)
summary['overall']['playerIntervals']=samples
summary['overall']['activeFixedTrials']=sum(tally(g)['repeat'] for g in groups)
assert len(faults)==len(allruns)-summary['overall']['clean']
assert len(impacts)==summary['overall']['raw']
assert len(individual)==summary['overall']['attempts']
table('arms.csv',byarm)
table('attempts.csv.gz',individual)
table('contacts.csv.gz',impacts)
table('failures.csv',faults)
table('paired.csv',comparison)
table('differences.csv',gainlog)
store('totals.json',(json.dumps(summary,indent=2)+'\n').encode())
print('Counts',len(allruns),len(individual),len(impacts),len(faults),len(byarm),samples)
print('Overall',summary['overall'])
for g in groups:
 z=summary[g]['active']
 print(g,summary[g]['clean'],summary[g]['causes'],'active',z['raw'],z['cleanHits'],z['cleanRepeat'],z['through'],z['unsupported'],z['long'],z['brake'])
 if g in groups[:2]:print('both launched',summary[g]['paired']['bothLaunched'],summary[g]['paired']['bothLaunchedAndOpportunity'])
