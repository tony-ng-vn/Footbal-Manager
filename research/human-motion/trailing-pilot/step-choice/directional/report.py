"""Check quartets before reporting any outcomes."""
from test import D, groups, jobs, raw, repeat, np, json
from collections import Counter

data = list(map(json.loads,raw.read_text().splitlines()))
assert len(data)==430
bad = [(i,r['error']) for i,r in enumerate(data) if 'error' in r]
print('invalid',bad,'repeats',data[426:]==[data[i] for i in repeat])
if bad:
    (D/'invalid.txt').write_text(repr(bad)+'\n')
    raise SystemExit('Withhold: invalid quartets')
assert data[426:]==[data[i] for i in repeat]
pairs = [i for i in range(426) if jobs[i][2] and jobs[i][-1]==1]
for i in pairs:
    a,b = data[i:i+2]
    assert all(a[k]==b[k] for k in ('status','ends','route','at'))
    for k in ('scores','cost'):
        assert np.allclose(a[k],b[k],atol=1e-6,rtol=0),(i,k,a[k],b[k])
print('mirrors',len(pairs))
chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
def code(x,n=2):
    if x is None:
        return '.'*n
    assert 0<=x<64**n
    return ''.join(chars[x//64**i%64] for i in reversed(range(n)))

def record(a):
    s,r = a['status'][:2]
    end = ''.join(code(t//2) for t in a['ends'][:2])
    at = a['at']
    scores = ''.join('***' if x==float('inf') else code(round(1000*x),3)
                     for x in a['scores'])
    return s+r+a['route']+end+code(None if at is None else at//2)+scores.ljust(9,'.')

def report(key,ids):
    rows = [data[i] for i in ids]
    z = np.array([[v[-1] for v in r['status']] for r in rows])
    s = z=='S'
    f = z=='F'
    def delta(b):
        return [(int((b[:,3]&~b[:,i]).sum()),int((~b[:,3]&b[:,i]).sum())) for i in range(3)]
    print(key,s.sum(0),s[:,:2].any(1).sum(),delta(s),delta(~f),
          Counter(r['route'] for r in rows))
    if len(rows)>=70:
        print(np.mean([r['cost'] for r in rows],axis=0).round(3).tolist())

with (D/'grid.txt').open('w') as out:
    for j,(kind,mu) in enumerate(groups):
        ids = range(71*j,71*j+70)
        report((kind,mu),ids)
        print(kind,mu,file=out)
        for i in range(ids.start,ids.stop,14):
            print(' '.join(record(data[k]) for k in range(i,i+14,2)),file=out)
        print('Q',record(data[ids.stop]),file=out)
ids = [i for i,j in enumerate(jobs) if j[2]]
print('status',Counter(x for i in ids for x in data[i]['status']))
report('push',ids)
report('quiet',[i for i,j in enumerate(jobs) if not j[2]])
for k in (2,3):
    for v in sorted(set(jobs[i][k] for i in ids)):
        report(v,[i for i in ids if jobs[i][k]==v])
