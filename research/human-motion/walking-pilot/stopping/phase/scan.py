"""Run from checkout root. Write stdout to scan.json."""
import sys, json
from pathlib import Path
root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
import stop as s

def pack(r):
    def q(i,n=1000):
        return round(float(r[i])*n)
    tail = None if r[24] is None else [round(float(x)*n) for x,n in zip(r[24],(1000,1000,100,10))]
    return [*r[6:10],q(10,1000000),q(13),q(14,100000),q(15,100000),
            *r[16:20],q(21,100),q(22),q(23,100),tail,r[-1]]

def dump(x):
    return json.dumps(x,separators=(",",":"),allow_nan=False)

def main():
    assert __debug__
    s.check(root/"stop.py","9289e6b9b05f47c0450c33e336adccfee2b099e9fa8abbfc1862c7e1b6046c10")
    path = root/"results.json"
    s.check(path,"8bc1269b64d100c1bcf68429cd94d4e5be017f0c1cd3de35c6831cb741d37fa8")
    old = json.loads(path.read_text())["groups"]
    refs,rows = [],[]
    grid = [1521+15*i for i in range(24)]
    for v,cues in [(.45,grid+[1860,1861,1879]),(.30,[1821,1860,1861])]:
        ref,go = s.run(v,0,"go")
        go = s.p.compact(go)
        group = next(g for g in old if g["continued"]==go)
        assert not set(cues).intersection(r[1] for r in group["rows"])
        refs.append(go)
        for t in cues:
            a,b = [s.run(v,0,k,t,ref) for k in ("now","wait")]
            assert a[1:6]==b[1:6] and a[5]==t+1
            rows.append([round(v*100),t,a[4],a[5],pack(a),pack(b)])
    meta = dict(go=s.schema["continued"],refs=refs,
        pair="cm/s cue priorFeet>=1N equalStatesEachThroughCue now wait; lead0 step2 phase=cue-1520",
        arm="observed torqueDelay motionDelay settledDelay dx_um maxAbsY_mm slipL_10um slipR_10um air other clipTicks firstClip peak_cNm minZ_mm peakTilt_cdeg tail fail",
        tail="last .5s minZ_mm maxSpeed_mm/s maxTilt_cdeg minFoot_dN",
        notes="2ms ticks; firstClip=[tick,joint]; rounded after frozen checks; empty passes",
        fail=s.schema["fail"],limits=s.schema["limits"],stable=s.schema["stable"])
    print(dump(meta)[:-1]+',"rows":[')
    print(",\n".join(map(dump,rows)))
    print("]}")

if __name__=="__main__":
    main()
