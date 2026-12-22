"""Offline optimistic bound, using only the frozen saved measurements."""
import json, os, math, sys
from pathlib import Path
root=Path(os.environ["HEADING_DIR"])
challenge=json.loads((root/'withdraw.json').read_text())
dt=1/120
tolerance=1e-8
def earliest(arm):
    assert arm['stats']['free']==arm['stats']['steps']==600
    assert arm['stats']['violations']==0
    x=arm['cuePosition']-tolerance
    v=arm['cueSpeed']-tolerance
    for step in range(1,421):
        v=max(-6-tolerance,v-9*dt-tolerance)
        x+=v*dt
        if x<=2.5+.55+tolerance:
            return step
    raise ValueError('No feasible arrival within the observation')
out=[]
for row in challenge['rows']:
    if row['action']!='withdraw': continue
    a,b=row['stock'],row['trial']
    s,t=earliest(a),earliest(b)
    baseSteps=round(a['arrival']/dt)
    actualSteps=round(b['arrival']/dt)
    assert math.isclose(baseSteps*dt,a['arrival'],abs_tol=tolerance)
    assert math.isclose(actualSteps*dt,b['arrival'],abs_tol=tolerance)
    assert s<=baseSteps and t<=actualSteps
    out.append(dict(side=row['side'],bearing=row['bearing'],stockEarliestSteps=s,
        stockActualSteps=baseSteps,trialEarliestSteps=t,trialActualSteps=actualSteps,
        earliestSeconds=t*dt,minimumDelaySeconds=(t-baseSteps)*dt,
        actualDelaySeconds=(actualSteps-baseSteps)*dt,unavoidable=t>baseSteps+1))
assert len(out)==4
print(json.dumps(out,indent=2))
with (root/sys.argv[1]).open('x') as f: json.dump(out,f,indent=2); f.write('\n')
