"""Measure contact and separation for already spent openings and quiet controls."""
import sys,json
sys.path.insert(0,'research/phase1/body')
from dataclasses import replace
from receiving import *
q=next(cases("controls"))
probes=[q,replace(q,speed=3.),replace(q,speed=3.6,angle=12.),replace(q,speed=4.4,angle=-18.)]
probes.extend(c for group in ['validation','final'] for c in cases(group) if c.sign>0 and c.seed in (9851102,9851209,9851210,9851206,9851214))
rows=[]
for c in probes:
    m,d=setup(c)
    p=Player('early_brace')
    obs=Contacts(m)
    bursts=[]
    snapshots=[]
    for k in range(c.onset+c.lead+360):
        disturb(c,m,d,k)
        mj.mj_step1(m,d)
        sole=d.geom(c.target.replace('foot','sole'))
        local=sole.xmat.reshape(3,3).T @ (d.qpos[-7:-4]-sole.xpos)
        g=np.linalg.norm(np.maximum(np.abs(local)-m.geom_size[sole.id],0))-.11
        event=dict(k=k,offset_ms=2*(k-(obs.hit or k)),x=round(float(local[0]),4),y=round(float(local[1]),4),gap_mm=round(1000*float(g),3),velocity=d.qvel[-6:-4].round(4).tolist(),load=np.round(obs.load).tolist())
        d.ctrl[:]=p.request(d)
        mj.mj_step2(m,d)
        prev=obs.episodes
        obs.measure(m,d,k,k-c.onset,c.grip)
        if obs.episodes>prev:bursts.append(event)
        if obs.hit and ((k-obs.hit)%25==0 or k%25==0 and k-obs.hit<80) and k-obs.hit<=250:
            snapshots.append(event)
    rows.append(dict(id=[c.seed,c.speed,c.angle],first=obs.first,loaded_ms=2*obs.loaded,bursts=bursts,history=snapshots))
print(json.dumps(rows,indent=1))
for row in rows:
    print(row['id'],row['first'],'ms',row['loaded_ms'],'touches',[(f['offset_ms'],f['velocity']) for f in row['bursts'][:6]],'sampling (ms, X, Y, gap mm, load)',[(f['offset_ms'],f['x'],f['y'],f['gap_mm'],f['load']) for f in row['history'] if f['offset_ms'] in [50,100,150,200,250,300]],file=sys.stderr)
