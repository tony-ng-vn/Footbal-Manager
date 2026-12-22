"""Check first contact in two unforced vertical arrivals without using the engine or the sweep helper.
The spin axis is parallel to flight, so Magnus acceleration vanishes before contact.
Solve vertical quadratic drag exactly until the sphere first reaches the finite cylinder.
"""
import math,json,sys,hashlib
from pathlib import Path
base=Path(__file__).resolve().parent
R=.11;B=.1;g=9.81;drag=.5*1.225*math.pi*R**2*.24/.43
V=math.sqrt(g/drag)
def clearance(d,z,top):
    return math.hypot(max(0,d-B),max(0,z+R-top))-R
def contact(c,top=.12):
    def gap(t):
        z=c['z']-math.log(math.cosh(t*g/V)-c['down']/V*math.sinh(t*g/V))/drag
        d=math.hypot(.212-c['pace']*t,c['offset'])
        return clearance(d,z,top)
    lo=0.;hi=.06
    assert gap(lo)>0 and gap(hi)<0 and c['pace']*hi<.212
    for _ in range(60):
        mid=(lo+hi)/2
        if gap(mid)>0:lo=mid
        else:hi=mid
    assert abs(gap(hi))<=1e-12
    return hi
src=base.parent/'ball/support/overlap-squeeze-raw.json'
path=base.parent/'ball/rounded/baseline-paths.json'
cases=json.loads(src.read_bytes());sample=json.loads(path.read_bytes())
out=[]
for q in cases:
    if q['model'] not in ('stock','chosen'):continue
    c=q['c'];first=contact(c)
    free=next(r['firstTouch'] for r in sample if r['model']==('flat' if q['model']=='chosen' else 'stock') and r['c']['k']==c['k'])
    assert abs(first-free)<0.00001
    assert contact({**c,'offset':-c['offset']})==first
    assert contact(c,.11)>first>contact(c,.13)
    gaps=[clearance(x['gap']+B+R,gp['position']['z'],.12) for gp in q['groups'] for x in gp['loads']]
    a=dict(k=c['k'],old=q['model'],reactions=len(gaps),first_ms=q['groups'][0]['time']*1000,
           min_gap_mm=min(gaps)*1000,max_gap_mm=max(gaps)*1000,unforced_rim_ms=first*1000,
           earlier_by_ms=(first-q['groups'][0]['time'])*1000,mechanical_error_us=(free-first)*1e6,
           lower_rim_ms=contact(c,.11)*1000,higher_rim_ms=contact(c,.13)*1000)
    out.append(a);print(c['k'],q['model'],*[round(v,6) for v in list(a.values())[2:]])
    assert min(gaps)>0 and a['earlier_by_ms']>0
if len(sys.argv)>1:
    with Path(sys.argv[1]).open("x") as f:json.dump(dict(rows=out,histories=hashlib.sha256(src.read_bytes()).hexdigest(),compare=hashlib.sha256(path.read_bytes()).hexdigest()),f,indent=2)
