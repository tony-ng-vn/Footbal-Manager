"""Smoke controls for the definitions before inspecting the tempo rows."""
import tempo as m
def e(t,p='away-6',label='pass',x=0,y=0):
    return {'time':t,'kind':'strike' if label in ['pass','carry','shoot'] else label,'action':label,
            'player':p,'team':int('away' in p),'position':{'x':x,'y':y}}
def trial(*args):
    start=[e(.1,label='restart'),e(.2,label='carry'),e(.3)]
    return m.sim(start+list(args))[0][0]
def test():
    p='away-7'; other='home-6'
    assert trial(e(1,p,x=12),e(2,'away-1','touch',x=20))['delay']==0
    assert trial(e(1,p,x=12),e(2,'away-1','touch',x=20))['outgoing']==8
    q=trial(e(1,p,'touch',12),e(1.1,p,'control',12),e(1.6,p,'carry',13),e(2,p,'pass',14),e(2.5,other,'touch',19))
    assert q['delay']==1 and q['moves']==2 and not q['delivered']
    assert trial(e(1,p,'touch',12),e(1.1,other,'touch',12),e(1.2,p,x=13))['delay'] is None
    assert not m.sim([e(.1,label='restart'),e(.3),e(.8,p,label='touch'),e(.9,p)])[0]
    assert not m.sim([e(.1,label='carry'),e(.3),e(.8,p,label='touch'),e(.8,other,label='touch')])[0]
    assert trial(e(1,p,'touch',12),e(1.5,label='out'),e(1.6,p))['delay'] is None
    assert trial(e(1,p,'touch',12),e(6.1,p))['delay'] is None
    assert trial(e(1,p,'touch',12),e(6,p))['delay']==5
    assert trial(e(1,p,'touch',12),e(1,p),e(1,p,label='touch'))['delay']==0
    assert m.stats([q])['n']==1 and m.stats([q])['passes']==1
    assert m.secs('01:03:48.171')==3828.171
    from copy import deepcopy
    def a(i,kind,p,t,x):
        return dict(index=i,id=str(i),type=dict(name=kind),timestamp='00:00:0'+t,player=dict(id=p),period=1,team=dict(id=1),possession=2,location=[x,35],play_pattern=dict(name='Regular Play'))
    events=[a(1,'Pass',6,'0.000',15),a(2,'Ball Receipt*',7,'1.100',31),a(3,'Pass',7,'1.100',31)]
    for idx in [0,2]:
        events[idx].update({'pass':dict(height=dict(name='Ground Pass'),recipient=dict(id=7 if idx==0 else 9),end_location=[31 if idx==0 else 21,35]),'related_events':['2'] if idx==0 else [],'duration':1.1})
    assert m.real(events)[0][0]['delay']==0
    assert m.real(events)[0][0]['incoming']==14
    n=deepcopy(events);n[2]['possession']=3
    assert m.real(n)[0][0]['delay'] is None
    n=deepcopy(events);n[1]['ball_receipt']={'outcome':{'name':'Incomplete'}}
    assert not m.real(n)[0]
    n=deepcopy(events);n[1]['period']=2
    assert not m.real(n)[0]
    n=deepcopy(events);n[0]['pass']['height']['name']='High Pass'
    assert not m.real(n)[0]
    print('tempo controls passed')
if __name__=='__main__':test()
