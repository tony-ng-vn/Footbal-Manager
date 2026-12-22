import numpy as np
from pace import estimate
def simple(last, others=9, ball_x=22, side=1, t=(1,2,3), period=(1,1,1)):
 p=np.array([[[0.,0.],[4,others]],[[4.,0.],[4,others]],[[*last],[4,others]]])
 b=np.array([[ball_x-2.,0.],[ball_x,0.],[ball_x+2.,0.]])
 return estimate(np.array(t),np.array(period),p*side,b*side)
for action,case in [('advance',[8,0]),('return',[0,0]),('settle',[4.7,0]),('across',[4,4])]:
 for side in (1,-1):
  r=simple(case,side=side)
  assert r['original']['a']==1 if action in ('advance','return','across') else r['original']['a']==0
  assert r['clear'][action]==1 and r['clear']['entries']==1
assert simple([0,0],others=1.1)['clear']['entries']==0
for args in (dict(period=(1,1,2)),dict(t=(1,3,4)),dict(ball_x=4),dict(ball_x=53)):
 assert simple([0,0],**args)['clear']['entries']==0
assert simple([0,0],ball_x=4)['near']['entries']==1
assert simple([0,0],ball_x=13)['far']['entries']==0
assert simple([0,0],others=4)['spaced']['entries']==0
assert simple([0,0])['original']['r']==1
assert simple([8,0])['original']['r']==0
assert simple([15,0])['clear']['entries']==0
print('pass: forward, retreat, settle, travel across, mirrors, isolation, periods, gaps, pitch, speed, far, near, spaced')
