import sys,json
from pathlib import Path
b = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(b))
import stride as z
s = z.s

def main():
    assert __debug__
    s.check(b/"stride.py","295e2bcf4ef6f6b02ca00a09f2917232e45201d5c3a98f39729ab105df0cfd21")
    s.check(b/"results.json","d6e5e8fd02e2683b71397d781ed2ad597110753bf85a27e90c390eba3668df8c")
    s.check(b.parent/"scan.json","52a6b6ac069acd941509f06a7585e089f889defa832c1e52114dceb7e82c9177")
    s.check(b.parents[1]/"stop.py","9289e6b9b05f47c0450c33e336adccfee2b099e9fa8abbfc1862c7e1b6046c10")
    old = json.loads((b/"results.json").read_text())["rows"]
    ref,go = s.run(.45,0,"go")
    assert z.p.compact(go) in json.loads((b.parent/"scan.json").read_text())["refs"]
    rows,dx = {},{}
    orig = s.policy
    try:
        s.policy = z.policy
        for t in range(1819,1881):
            r = s.run(.45,0,"stride",t,ref)
            assert r[5]==t+1
            rows[t] = z.short(z.scan.pack(r))
            dx[t] = float(r[10])
    finally:
        s.policy = orig
    same = [rows[t]==c for v,t,_,a,w,c in old if v==45 and t in rows]
    assert len(same)==12 and all(same)
    peak = max((abs(dx[t]-dx[t-1]),t-1,t) for t in range(1820,1881))
    meta = dict(speed=.45,lead=0,overlaps=len(same),maxAbsDxM_from_to=peak,
        row="cue torqueDelay settleDelay dx_um clipTicks firstClip peak_cNm fail; 2ms ticks; empty passes")
    print(z.scan.dump(meta)[:-1]+',"rows":[')
    print(",\n".join(z.scan.dump([t,*a]) for t,a in rows.items()))
    print("]}")

if __name__=="__main__":
    main()
