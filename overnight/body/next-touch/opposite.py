"""A post-freeze falsification on the previously inspected validation success."""
import hashlib,sys,json
from dataclasses import replace
from pathlib import Path
sys.path.insert(0,'research/phase1/body/next_touch')
from experiment import run_pair, fixtures, report
from touch_cost import Live
root=Path(__file__).parent
def prefix(c, stop):
    h=hashlib.sha256()
    live=Live(c,'steer')
    live.block(0,stop,digest=h)
    return h.hexdigest()
def test(a,b,k):
    old=prefix(a,k)
    assert old==prefix(b,k)
    assert prefix(a,k+1)!=prefix(b,k+1)
    return dict(seed=a.seed,first_different_sample=k,matched_prior_state_and_motor_digest=old)
c=fixtures('validation')[2]
opposite=replace(c,lateral=-c.lateral,back=-c.back)
counter=fixtures('final')[24]
p1=test(c,opposite,c.onset)
p2=test(counter,replace(counter,counter=0),counter.onset+100)
row=run_pair(opposite,'steer',controls=True,recovery=True)
data=report('opposite','steer',[row])
data['prefix_checks']=[p1,p2]
(root/'opposite.json').write_text(json.dumps(data,separators=(',',':'),allow_nan=False)+'\n')
print(p1,p2)
for name in ('passive','recovery','primary','contrary','cancel'):
    a=row[name]
    print(name,'first',a['intended'],'fall',a['fall_ms'],'slip',a['slip_mm'],'score',a.get('score',{}).get('status'))
