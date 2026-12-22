from pathlib import Path
import json
p=Path(__file__).parent
x=json.loads((p/'motor-evidence.json').read_bytes())
for neg in x['negative']:
 if neg['category']!='prior' or neg['r']['label']!='fresh':continue
 r=neg['r']
 print(r['key'],r['id'],r['step'],'u',r['u'],'gap',r['gap'],'N s',r['size'],'actual',r['actual'],'other',r['afterOther'],'sim',r['sim'],'load',r['kind'])
 for g in [*neg['earlier'],neg['g']]:
  print(' ',g['u'],[(h['id'],round(1e6*h['gap'],3),h['kind'],round(h['size'],5),round(h['after'],5))for h in g['loads']])
z=json.loads((p/'validation.json').read_bytes())
for r in z['fixed']:
 if r['name'] not in ('stock','unified'):continue
 print(r['name'], r['prefix'],r['step'],r['raw'],r['sameStock'],'gap',[(h[0],round(h[2],7),round(1000*h[3],5),round(h[8],6))for h in r['events']][:6])
for r in z['burst']:
 if r['name']=='unified':print(r['prefix'],r['maxZ'],'actual positive gap priors',r['early'])
print('live')
for i in ['0','1','2']:
 for r in json.load(open(p/('fresh-l'+i+'-live.json'))):
  print(r['seed'],r['name'],r['sampleHash'][:6],r['summary']['high'],r['summary']['early'],len(r['sameTape']),len(r['changeKinds']))
