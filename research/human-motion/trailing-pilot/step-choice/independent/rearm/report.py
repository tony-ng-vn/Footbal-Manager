"""Recompute comparisons without MuJoCo."""
from collections import Counter
from pathlib import Path
from statistics import mean
from types import SimpleNamespace

here = Path(__file__).resolve().parent
grid = (here/'plan.txt').read_text().split('onset delay follow\n')[1].split('\n\n')[0]
delays = {s.split()[0]:int(s.split()[4]) for s in grid.splitlines()}


def read(line):
    key,first,at,opened,again,route,scores,er,ec,ea,hits,*tail = line.split()
    tag = key.rstrip('+-')
    case = tag[3:]
    delay = delays[case]
    at,opened,again = [None if t=='-' else int(t) for t in (at,opened,again)]
    assert (first == '-') == (at is None) and (route == '-') == (again is None)
    if opened is not None:
        assert first == 'V' and opened >= at+500
    if again is not None:
        assert again >= opened and route in ('R','V')
    ends = tuple(map(int,(er,ec,ea)))
    r,c,a = scores[:2],scores[2:4],scores[4:]
    for score,end,hit in zip((r,c,a),ends,hits,strict=True):
        assert 0 < end <= 8000 and end % 2 == 0
        assert (end <= 5000) == (score[0]=='F') and (end==8000 or score[1]=='F')
        assert (hit=='1') == (0 < delay < end)
    assert max(map(int,tail[:3])) <= 10000
    z = list(map(int,tail[3:]))
    assert min(z) >= 0 and len(z) == (20 if route=='R' else 8)
    costs = [z[i:i+4] for i in range(0,len(z),4)]
    if route != 'R':
        assert c==a and ec==ea
        costs.extend([costs[1]]*3)
    if ends[1] <= ends[2]:
        assert costs[1] == costs[3]
    if ends[2] <= ends[1]:
        assert costs[2] == costs[4]
    for sign in (key[-1] if tag!=key else '+' if case=='Z' else '+-'):
        yield SimpleNamespace(tag=tag,case=case,sign=sign,hits=hits,delay=delay,
                              first=first,at=at,opened=opened,again=again,route=route,
                              scores=(r,c,a),ends=ends,costs=costs)


def load():
    rows = [r for line in (here/'results.txt').read_text().splitlines() for r in read(line)]
    assert [(r.tag,r.sign) for r in rows] == [
        (g+k,d) for g in ['O55','X55','O85','X30'] for k in delays
        if g=='O55' or k not in ('P','Q2') for d in ('+' if k=='Z' else '+-')]
    return rows


def report(label,rows):
    if not rows:
        return
    for h in (0,1):
        states = [tuple(v[h]=='S' for v in r.scores) for r in rows]
        print(label, (5,8)[h], len(rows), *(sum(col) for col in zip(*states)),
              *(sum(s[2] and not s[i] for s in states) for i in (1,0)),
              *(sum(not s[2] and s[i] for s in states) for i in (1,0)),
              sum(not s[1] and not s[2] for s in states),
              sum(r.scores[1][h]!='F' and r.scores[2][h]=='F' for r in rows))
    print('hits',Counter(r.hits for r in rows),'opened',sum(r.opened is not None for r in rows),
          'second',Counter(r.route for r in rows))


def costs(label,rows):
    if rows:
        for i,arm in enumerate(['R','C','A','matchedC','matchedA']):
            print(label,arm,*[f'{mean(r.costs[i][j] for r in rows)/scale:.3f}'
                              for j,scale in enumerate((1000,1,10,100))])


if __name__ == '__main__':
    rows = load()
    fresh = [r for r in rows if r.delay in (280,2400)]
    delivered = [r for r in fresh if r.hits=='111']
    print('False requests',[(r.tag,r.sign) for r in rows if r.again is not None and
                             (not r.delay or r.again < r.delay)])
    print('Group horizon n stableR C A gainC gainR lossC lossR failCA newFallVsC')
    report('quiet',[r for r in rows if r.case=='Z'])
    report('single',[r for r in rows if r.case in ('L','D','E')])
    report('prior',[r for r in rows if r.delay==1800])
    report('fresh',fresh)
    report('delivered',delivered)
    report('early fall',[r for r in fresh if r.hits!='111'])
    for name,pool in [('all',fresh),('delivered',delivered)]:
        for d in (280,2400):
            for k in ('13','24'):
                report(f'{name} {d} {k}',[r for r in pool if r.delay==d and r.case[-1] in k])
        costs(name,pool)
    for r in rows:
        if r.sign=='+' and (r.again is not None or r.hits not in ('000','111') or
                            r.scores[0]!=r.scores[2]):
            print(r.tag,r.at,r.opened,r.again,r.route,r.hits,r.scores,r.ends)
