import sys
sys.path.insert(0,'research/phase1/body/next_touch')
from trial import *
from experiment import fixtures
arm=sys.argv[1]
case=fixtures(sys.argv[2])[int(sys.argv[3])]
lane=int(sys.argv[4])
tr=simulate(case,arm,lane)
side=BOOTS.index(tr.row['command']['boot'])
k=tr.episodes[0]['start']
cue=tr.row['command']['start']
g=tr.gap(side)
print('case',case,'side',side,'cue',2*(cue-k),'step',tr.row['step_request'],'command',tr.row['command'])
print('ms gapmm ball xyz   toe xyz   RPY*y    load LR    travel LR   pelvis xyz')
for t in range(k,k+240,10):
    mat=tr.rotation[t,side]
    toe=tr.sole[t,side]+mat@np.array([.135,0.,.045])
    print(2*(t-k),round(g[t]*1000,1),*[np.round(v*1000).astype(int).tolist() for v in (tr.q[t,-7:-4],toe,mat[[2,2,1],[1,0,0]])],tr.load[t].round().astype(int).tolist(),(tr.travel[t]*1000).round(1).tolist(),(tr.q[t,:3]*1000).round().astype(int).tolist())
print('events',tr.episodes[:4])
