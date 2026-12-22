from pathlib import Path
import sys,hashlib,json
d=Path(__file__).resolve().parent
page=d.parent/'One decision later.html'
src=d/'post-atlas.template.html'
raw=(d/'post-atlas.json').read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(raw)=='7ddb3d47cf74d19005bc220c4146dba0b28390df48794b8c8a272a3c9efa1f6c'
r=json.loads(raw)
assert sha((d/'post-atlas.mjs').read_bytes())==r['signature']
for t in r['meta']:
 assert sha((d/f"post-boundary-{t['seed']}.json").read_bytes())==t['prior']
 assert sha((d/f"post-{t['seed']}.json.gz").read_bytes())==t['input']
def sanity(t):
 assert len(t['trials'])==2
 a,b=t['trials']
 assert a['prefix']==b['prefix'] and a['f'][:24]==b['f'][:24]
 assert (a['stream']==b['stream'])== (not t['touched'])
 for s in (a,b):
  assert len(s['f'])==85 and all(len(f['p'])==22 and f['tick']==t['gate']-24+i for i,f in enumerate(s['f']))
  assert s['ev'][0]['time']==t['label']['time']
  assert all(x['kind'] in ('strike','touch') and x['player'] in r['roster'] for x in s['ev'])
  assert s['request']==s['f'][24]['a']
  assert all(f['why'] for f in s['f'])
for t in r['films']:sanity(t)
a,b,c,e=r['films']
x,y=[s['ev'] for s in a['trials']]
assert [s['player'] for s in x]==['away-6','away-6','home-10','home-9']
assert abs(x[2]['time']-x[1]['time']-.008014830839672)<1e-12
assert [s['player'] for s in y]==['away-6','home-10','home-10','away-6','away-9','away-9']
assert [f"{s['len']:.2f}" for s in b['trials']]==['0.30','1.10']
assert c['trials'][0]==c['trials'][1]
assert len(e['trials'][1]['ev'])==1
template=src.read_text()
assert template.count('__DATA__')==1
assert b'<' not in raw
target=template.replace('__DATA__',raw.decode('utf8').strip()).encode('utf8')
if sys.argv[1]=='save':
 with page.open('xb') as fp:fp.write(target)
elif sys.argv[1]=='update':
 assert sha(page.read_bytes())==sys.argv[2] and len(sys.argv)==3
 page.write_bytes(target)
else:assert sys.argv[1]=='check'
assert target==page.read_bytes()
print('Complete 85-sample recordings verified in both arms of all four trials.')
print(len(target),sha(target))
