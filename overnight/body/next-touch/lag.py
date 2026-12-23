import sys
sys.path.insert(0,'research/phase1/body/next_touch')
from trial import *
from experiment import fixtures
arm=sys.argv[1]
case=fixtures(sys.argv[2])[int(sys.argv[3])]
lane=int(sys.argv[4])
tr=simulate(case,arm,lane)
cmd=tr.row['command']
side=BOOTS.index(cmd['boot'])
j=cmd['hip']
k=tr.episodes[0]['start']
cue=cmd['start']
from receiving import Player
pl=Player('early_brace')
swing=RESPONSES[arm](pl.model,lane)
print('t, goal bend forward lateral [mrad], leg q [mrad], qvel [rad/s], torque Nm, ankle xy [mm], pelvis xy [mm], slip [mm]')
for t in list(range(cue,cue+235,10))+list(range(cue+250,cue+400,25)):
    mat=tr.rotation[t,side]
    ankle=tr.sole[t,side]-mat@np.array([.055,0.,-.045])
    goal=swing.shape((t-cue)/500.)
    print(2*(t-cue),np.round(np.array(goal[:3])*1000).astype(int).tolist(),np.round(1000*tr.q[t,7+j:7+j+6]).astype(int).tolist(),np.round(tr.v[t,6+j:6+j+6],1).tolist(),np.round(tr.command[t,j:j+6]).astype(int).tolist(),(ankle[:2]*1000).round().astype(int).tolist(),(tr.q[t,:2]*1000).round().astype(int).tolist(),(tr.travel[t]*1000).round(1).tolist())
