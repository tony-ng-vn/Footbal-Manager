"""Match the separate idealized calculation to the exact recorded game states."""
from pathlib import Path
import json,hashlib,csv,sys
C=Path(__file__).resolve().parent
reference=C.parents[1]/'receipts/pinch-ideal.json'
ideal=json.loads(reference.read_text())
measured=(C/'pressure-both.json').read_bytes()
assert hashlib.sha256(measured).hexdigest()==ideal['source']
def key(x):return x['speed'],x['ratio'],x['gapMM']
two={key(x):x for x in json.loads(measured)['rows']if x['style']=='two'}
assert len(ideal['grid'])==len(two)==60
predicted=[]
for g in ideal['grid']:
 m=two[key(g)]
 assert bool(m.get('fault'))==g['guard'] and g['groups']==m['groups']
 assert (g['predicted_guard']==(m['groups']==24))
 if g['predicted_guard']:predicted.append(m)
assert len(predicted)==30 and sum(bool(t.get('fault')) for t in predicted)==17
data=json.loads((C/'incidents-both.json').read_text())['two']
assert len(data['groups'])==len(ideal['trace'])==24
out=csv.writer(sys.stdout,lineterminator='\n')
out.writerow('ordinal accepted boot t_ms dt_us ideal_ms ideal_minus_actual_us closure_mps x_m z_m vx_before vx_after pending_other_gap_m normal_impulse_Ns'.split())
prev=0;worst=0
for n,g in enumerate(data['groups']+[data['nextHit']]):
 hit=g['trigger'][0]['id'];b=next(x for x in g['boots'] if x['id']==hit)
 other=next(x for x in g['boots']if x['id']!=hit)
 assert g['number']==n+1 and (n==0 or g['time']>prev)
 time=g['time']*1000
 if n<24:
  row=ideal['trace'][n];pred=row['predicted_ms']
  assert abs(row['actual_ms']-time)<1e-12
  assert abs(row['actual_closing_mps']-b['closing'])<1e-10
  worst=max(worst,abs(row['delta_us']))
 else:pred=ideal['example']['contact25_ms']
 incident=g['incident'];u=incident['position']
 out.writerow([n+1,int(g.get('accepted',False)),hit,time,(g['time']-prev)*1e6,pred,(pred-time)*1000,b['closing'],u['x'],u['z'],incident['velocity']['x'],
   g['after']['velocity']['x'] if n<24 else '',other['gap'],g['impulses'][0]['Jn'] if n<24 else ''])
 prev=g['time']
assert worst<3.69
print('Matched all 24 accepted game times and closing speeds. Worst ideal timing error in microseconds',worst,file=sys.stderr)
print('Matched 60/60 case labels. Of the 30 predicted to reach event 25 inside the interval, 17 threw and 13 finished on group 24.',file=sys.stderr)
print('Source pressure SHA-256',ideal['source'],file=sys.stderr)
print('Independent ideal result SHA-256',hashlib.sha256(reference.read_bytes()).hexdigest(),file=sys.stderr)
