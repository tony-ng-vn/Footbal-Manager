import sys
sys.path.insert(0,'research/phase1/body/next_touch')
from trial import *
from experiment import fixtures
for lane in (18,-18):
    a=simulate(fixtures('quiet')[0],'brake',lane)
    start=a.row['command']['start']
    e=a.episodes[1]
    print('lane',lane,e)
    print('ms, local ball relative to top mid toe (mm), body y before hip, ankle y, toe y (mm), ankle roll and pitch and hip roll (rad), angular speed hip yaw, roll, ankle roll (rad/s), unit impulse xy, predicted contact normal xy')
    for i in list(range(start+70,e['start'],5))+list(range(e['start'], e['stop']+1,1)):
        r=a.rotation[i,0]
        p=a.sole[i,0]
        toe=p+r@[.135,0.,.045]
        ankle=p-r@[.055,0.,-.045]
        diff=r.T@(a.q[i,-7:-4]-toe)
        c=diff.copy(); c[1]-=np.clip(c[1],-.055,.055)
        f=a.impulse[i]
        print(2*(i-start),np.round(1000*diff,2).tolist(),round(a.q[i,1]*1000,2),round(ankle[1]*1000,2),round(toe[1]*1000,2),a.q[i,[26,27,23]].round(3).tolist(),a.v[i,[21,22,25]].round(2).tolist(),np.round(f[:2]/max(1e-9,norm(f)),3).tolist(),np.round((r@c)[:2]/norm(c),3).tolist())
