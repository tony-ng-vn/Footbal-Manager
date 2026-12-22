"""Generate an offline tactical board from verified real match frames and a separately labelled control."""
from pathlib import Path
import json,gzip,hashlib,math
p=Path(__file__).resolve().parent
a=json.loads((p/'room-flight-83167.json').read_text())
b=json.loads((p/'room-proof.json').read_text())
c=json.loads(gzip.open(p/'run-cues83167.json.gz').read())
assert c['digest']==a['summary']['digest']
hit=next(q for q in a['data'] if q['trace'] is not None)
case=next(r for r in c['reads'] if r['k']==872)
assert hit['release']==case['release'] and hit['time']==case['time']
assert hit['actor']==case['actor']=='home-7'
assert len(a['film'])==47 and len(case['route'])==47
f={r['tick']:r for r in b['firstFollow']}
rows=[]
for i,(frame,q) in enumerate(zip(a['film'],case['route'],strict=True)):
    assert i+864==frame['tick']==q[0]
    assert frame['action']==q[1] and frame['target']==q[7:9]
    visible=[]
    for pid,team,x,y,face in frame['players']:
        if pid==case['actor']:assert q[2:4]==[x,y]
        if -33<x<-1 and 16<y<35:visible.append([int(pid.split('-')[1]),team,x,y,face])
    state=f.get(q[0])
    rows.append(dict(t=q[0]/20,k=q[0],p=visible,b=frame['ball'],dest=q[7:9],receiver=q[2:4],foot=frame['boot'],kind=state['arm'] if state else q[1]))
data=dict(frames=rows,when=hit['time'],point=case['end'],start=case['launch']['receiver'],launch=case['start'],
    aim=case['launch']['aim'],release=hit['release'],lateral=hit['plane']['lateral'],ghost=hit['plane'],back=hit['lead'],dx=case['end'][0]-case['start'][0],dy=case['end'][1]-case['start'][1])
assert all(any(i==7 and t==0 for i,t,*_ in r['p']) for r in rows)
assert sum(r['kind']=='room' for r in rows)>30
doc=(p/'pass-template.html').read_text()
assert doc.count('__EVIDENCE__')==1 and doc.isascii()
page=doc.replace('__EVIDENCE__',json.dumps(data,allow_nan=False,separators=(',',':')))
assert 'src="http' not in page and 'fetch(' not in page
dest=p.parent/'The pass to 7.html'
with dest.open('x') as f:f.write(page)
print(len(page),hashlib.sha256(page.encode()).hexdigest())
