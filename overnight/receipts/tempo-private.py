"""Private cue, outgoing action and counterexamples on an exact game prefix."""
from collections import Counter
import json,math,sys
from pathlib import Path
D=Path(__file__).resolve().parent
real=[]
for seed in (2201,2202,2203,2204,2205,83167):
 a=json.loads((D/f'tempo-trace-{seed}.json').read_text())
 for x in a['rows']:
  ns=[dict(zip(a['fields'],t)) for t in x['sight']]
  x['pre']=ns[:13];x['post']=ns[13:];x['at_contact']=ns[12];x['choices']=ns[6:13]
  assert x['at_contact']['tick']==x['incoming']['decisionTick']
  assert -.00000001<=x['when']-x['at_contact']['tick']/20<.0500001
  real.append(x)
def count(rows):
 last=[r['at_contact'] for r in rows]
 out=dict(cases=len(last),action=dict(Counter(r['action'] for r in last)),incoming_gate=sum(r['incomingGate'] for r in last),
   clear=sum(r['age']==0 for r in last),known=sum(r['age'] is not None for r in last),
   felt=sum(r['felt'] for r in last),recovering=sum(r['recovering'] for r in last),
   wanted=sum(r['request']>0 for r in last),prior_choice=sum(any(k['request']>0 for k in r['choices']) for r in rows),
   approaches=sum(r['believedSpeed']>1.5 for r in last if r['believedSpeed'] is not None),
   instant=sum(r['delay']==0 and r['result']=='pass' for r in rows))
 out['inside_gate']=dict(Counter(r['action'] for r in last if r['incomingGate']))
 out['outside_gate']=dict(Counter(r['action'] for r in last if not r['incomingGate']))
 return out
a=[r for r in real if r['when']<=180]
b=[r for r in real if r['when']>180 or (r['result']=='pass' and r['delay']<=.25+1e-8)]
print('first three min',count(a))
assert len(a)==90
print('counterexamples')
for x in b:
 n=x['at_contact']
 print(x['seed'],round(x['at'],3),x['actor'],round(x['when'],3),round(x['delay'],4),x['first'],round(n['believedSpeed'],3),n['age'],n['incomingGate'],n['action'],n['request'],n['chosenAt'],n['tick'],round(x['angle'],1))
for x in a:
 if x['seed']==2201 and x['when']<=11:print('opening',x['actor'],x['when'],x['at_contact']['action'])
with (D/'tempo-private.json').open('x') as f:json.dump(dict(n=len(real),first=count(a),selected=count(b),examples=[{k:v for k,v in r.items() if k not in ('choices','pre','post','sight')} for r in b]),f,indent=2)
