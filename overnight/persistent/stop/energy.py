# Sum signed energy on the exact recorded path, without turning a guide turn into a contact.
from pathlib import Path
import json,math
o=Path(__file__).resolve().parent
m=.43; M=2.5; I=2*m*.11**2/3
def dot(a,b):return sum(a[k]*b[k] for k in 'xyz')
def mag(a):return math.sqrt(dot(a,a))
def add(a,b,d=1):return {k:a[k]+d*b[k] for k in 'xyz'}
def scale(a,s):return {k:a[k]*s for k in 'xyz'}
def E(a):return .5*(m*dot(a['velocity'],a['velocity'])+I*dot(a['spin'],a['spin']))
def H(a):return .5*M*dot(a,a)
data=json.loads((o/'final-record.json').read_text())
row=next(q for q in data if q['name'].startswith('9871301') and q['name'].endswith('-47'))
obs=row['trials'][0]['a']
assert len(obs['events'])==len(obs['ground'])==1 and not obs['stops'] and not obs['loads']
vehicles={c['who']:c['prev'] for c in obs['events'][0]['list']}
out={}
def packet(name,initial,after,entries):
 delta=E(after)-E(initial)
 P=scale(add(after['velocity'],initial['velocity'],-1),m)
 loss=0;w=0;items=[]
 for c in entries:
  if not c['jn']:continue
  d=H(c['expected'])-H(c['prev'])
  w+=c['work']
  P=add(P,add(scale(add(c['expected'],c['prev'],-1),M),c['R'],-1))
  loss+=d
  items.append(dict(who=c['who'],incoming=c['u'],Jn=c['jn'],gap=c['gap'],J=c['J'],R=c['R'],W=c['work'],deltaFoot=d,deltaZ=H(c['expected'])-H(c['delivered'])))
 out[name]=dict(items=items,dKball=delta,dKfeet=loss,work=w,loss=w-delta-loss,momentumError=mag(P))
event=obs['events'][0]
packet('hit',event['before'],event['after'],event['list'])
g=obs['ground'][0]
out['landing']=dict(dK=E(g['grounded'])-E(g['before']),before=g['before'],after=g['grounded'])
packet('support',g['grounded'],g['result']['ball'],g['list'])
turns=[]
# Player order in this measured input is home-8 then away-4.
args=json.loads((o.parent.parent/'ball/rounded/witnesses.json').read_text())
raw=next(z for z in args if z['key']+'-'+str(z['step'])==row['name'])
players=raw['inputs'][1]
for i,p in enumerate(players):
 key=p['id']
 if key not in vehicles:continue
 c=next((q for q in g['list'] if q['who']==key),None)
 if c is None:c=next(q for q in event['list'] if q['who']==key)
 b=c['delivered'];a=obs['last'][i]['v'];R=scale(add(a,b,-1),M)
 w=dot(R,vehicles[key]);dK=H(a)-H(b)
 turns.append(dict(who=key,driver=vehicles[key],R=R,work=w,dK=dK,error=w-dK))
out['turns']=turns
out['finalFreeBallKChange']=E(obs['a']['b'])-E(g['result']['ball'])
out['driverWork']=out['hit']['work']+out['support']['work']+sum(t['work'] for t in turns)
out['netK']=out['hit']['dKball']+out['hit']['dKfeet']+out['landing']['dK']+out['support']['dKball']+out['support']['dKfeet']+sum(t['dK'] for t in turns)+out['finalFreeBallKChange']
out['loss']=out['driverWork']-out['netK']
(o/'energy.json').write_text(json.dumps(out,indent=2)+'\n')
for k in ['hit','support']:print(k,{x:v for x,v in out[k].items() if x!='items'})
print('landing',out['landing']['dK'],'turns',turns,'total',out['driverWork'],out['netK'],out['loss'])
