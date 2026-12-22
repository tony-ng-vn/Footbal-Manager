"""High-precision control plus an analytic feasibility bound. Never modifies the solver."""
import os,runpy,json
from pathlib import Path
from decimal import Decimal as D
o=Path(__file__).parent
r=Path(os.environ.get('R',o.parent/'receipts'))
old=runpy.run_path(str(r/'pinch-ideal.py'),run_name='ideal_reference')
truth=json.loads((r/'pinch-ideal.json').read_text())
assert truth['example']['limit_ms']==old['trial']()[0]['limit_ms']
dt=D(1)/120
p0=D('-.43')*6
mass=D('2.5')
ball=D('.43')
def rigid(e):
 series,tmax=old['relative'](D(4),D('1.5'),D('.03'),D(e),mass,220)
 if tmax:return {'collapse':True,'ms':float(tmax*1000),'speed':float(p0/(ball+mass*2)),'momentum':float(p0)}
 assert len(series)<220
 values=old['direct'](D(4),D('1.5'),D('.03'),D(e),mass,False,len(series))
 inStep=sum(row[0]<=dt for row in values)
 t,c,flight,j,E,v=values[inStep-1]
 return {'collapse':False,'total':len(series),'within':inStep,'lastInside_ms':float(1000*t),'lastInsideClosing':float(c),
         'vAtStep':float(v),'eAtStep':float(E),'lastEver_ms':float(values[-1][0]*1000),'vEver':float(values[-1][-1]),'momentum':float(p0)}
panel=[]
for name,e in [('default','.31'),('e0.315','.315'),('e1','1')]:
 data=json.loads((o/('ideal-'+name+'.json')).read_text())
 case=rigid(e);row=data['example'];actual=data['actual']
 case['e']=e
 case['model']={k:v for k,v in row.items() if k!='hits'}
 case['match']={k:v for k,v in actual.items() if k!='hits'}
 case['deltaV']=row['vx']-case.get('speed',case.get('vAtStep'))
 panel.append(case)
 print(e,'exact',str({k:v for k,v in case.items() if k not in ['model','match']}),'model',row['n'],row['ms'],row['vx'])
assert panel[1]['total']==106 and panel[1]['within']==56
base=json.loads((o/'ideal-default.json').read_text())['panel']['rowsData']
finite=[row for row in base if not row['collapse'] and row['baseline']['n']!=row['rigid']['inside']]
initial=sum(1 for x in base if x['collapse'])
# With a fully extended immobile ankle offset, a purely axial moving carrier
# cannot recoil farther. Both finite bodies in front must achieve at least U.
U=D('.2')
bound={'minimumNormalSpeed':float(U),'minimumBallPlusPassiveEnergyJ':float((mass+ball)*U*U/2),
 'inwardReactionNs':float((mass+ball)*U),'oppositeReactionNs':float(mass*U),'driverWorkJ':float((mass+ball)*U*U)}
print('finite changed inputs',len(finite),'collapsed',initial,'bound',bound)
(o/'limit.json').write_text(json.dumps({'reference':panel,'critical':truth['critical_restitution'],'changedBeforeLimit':finite,
 'inside':initial,'axialNoRecoil':bound},indent=2))
