"""Read only the measured rows. No simulator or third-party imports."""
from pathlib import Path
from statistics import mean
from types import SimpleNamespace

here = Path(__file__).resolve().parent
grid = (here/'plan.txt').read_text().split('delay_ms follow\n')[1].split('\n\n')[0]
ids = [line.split()[0] for line in grid.splitlines()]
groups = [body+grip for body in 'OX' for grip in ('85','55','30')]


def decode(line):
    key,route,*fields = line.split()
    tag = key.rstrip('+-')
    assert route in ('R','V','-')
    at = hi = lo = None
    if route != '-':
        at,hi,lo = map(int,fields[:3])
        assert at % 2 == 0 and 0 <= at < 8000
        fields = fields[3:]
        # Do not infer exact threshold ties from rounded micro-units.
        if hi != 360000 and lo != -30000:
            assert (route == 'V') == (hi < 360000 and lo < -30000)
    scores,*values = fields
    ends = tuple(map(int,values[:3]))
    delivered = values[3]
    p,q,*z = map(int,values[4:])
    s,r,c = scores[:2],scores[2:4],scores[4:]
    chosen = int(route != 'V')
    assert c == (s,r)[chosen] and ends[2] == ends[chosen]
    assert delivered[2] == delivered[chosen] and max(p,q) <= 10000
    assert len(z) == (16 if route == 'V' else 8) and min(z) >= 0
    for score,end,hit in zip((s,r,c),ends,delivered,strict=True):
        assert 0 < end <= 8000 and end % 2 == 0
        assert (end <= 5000) == (score[0] == 'F')
        assert end == 8000 or score[1] == 'F'
        assert (hit == '1') == (tag[3] == 'T' and end > 1800)
    costs = [z[i:i+4] for i in range(0,len(z),4)]
    fs,fr = costs[:2]
    fc = (fs,fr)[chosen]
    mr,mc = costs[2:] if route == 'V' else (fr,fr)
    if ends[1] <= ends[2]:
        assert mr == fr
    if ends[2] <= ends[1]:
        assert mc == fc
    signs = key[-1] if key != tag else '+' if tag[3:] == 'Q' else '+-'
    for sign in signs:
        yield SimpleNamespace(group=tag[:3], case=tag[3:], sign=sign, route=route,
                              at=at, hi=hi, lo=lo, hits=delivered, scores=(s,r,c),
                              ends=ends, peaks=(p,q,(p,q)[chosen]), costs=(fs,fr,fc,mr,mc))


def load():
    rows = [r for line in (here/'results.txt').read_text().splitlines() for r in decode(line)]
    assert [(r.group,r.case,r.sign) for r in rows] == [
        (g,k,d) for g in groups for k in ids for d in ('+' if k=='Q' else '+-')]
    return rows


def summarize(label, rows, horizon=1):
    a,b,c = zip(*(tuple(v[horizon] for v in r.scores) for r in rows))
    counts = [len(rows),*(sum(r.route==d for r in rows) for d in '-RV')]
    counts += [v.count('S') for v in (a,b,c)]
    counts += [sum(test) for test in (
        (r!='S' and t=='S' for r,t in zip(b,c)),
        (r=='S' and t!='S' for r,t in zip(b,c)),
        (r!='F' and t=='F' for r,t in zip(b,c)),
        (s!='S' and r!='S' for s,r in zip(a,b)),
        (r!='S' and t!='S' for r,t in zip(b,c)),
        (s=='S' and t!='S' for s,t in zip(a,c)))]
    print(label,*counts)


def costs(label, rows):
    if not rows:
        return
    for i,arm in enumerate(('S','R','C','matchedR','matchedC')):
        print(label,arm,*[f'{mean(r.costs[i][j] for r in rows)/scale:.3f}'
                          for j,scale in enumerate((1000,1,10,100))])


if __name__ == '__main__':
    rows = load()
    singles = [r for r in rows if r.case[0] not in 'QT']
    stress = [r for r in rows if r.case[0] == 'T']
    quiet = [r for r in rows if r.case == 'Q']
    delivered = [r for r in stress if r.hits == '111']
    early = [r for r in stress if r.hits != '111']
    assert all(r.route=='V' and r.at < 1800 for r in stress)
    for h in (0,1):
        print((5,8)[h],'seconds. Group n - R V stableS stableR stableC gains losses newFalls failSR failRC missedS')
        summarize('quiet',quiet,h)
        for k in 'LBDF':
            summarize(k,[r for r in singles if r.case.startswith(k)],h)
        summarize('delivered',delivered,h)
        summarize('early',early,h)
        for k in ('T1','T2','T3','T4'):
            summarize(k,[r for r in delivered if r.case==k],h)
        for label,pool in [('single',singles),('double',stress)]:
            summarize(label,pool,h)
            for g in ['O','X',*groups]:
                summarize(g,[r for r in pool if r.group.startswith(g)],h)
            for r in pool:
                s,b,c = (v[h] for v in r.scores)
                if b!=c or (s=='S' and c!='S'):
                    print(r.group,r.case,r.sign,s+b+c,r.at,r.hi,r.lo,r.ends,r.hits)
    print('Mean slip mm, under 20 N ms, load N, torque RMS Nm')
    costs('delivered',delivered)
    costs('early',early)
    for label,pool in [('single',singles),('double',stress),('quiet',quiet)]:
        costs(label,pool)
        costs(label+' veto',[r for r in pool if r.route=='V'])
