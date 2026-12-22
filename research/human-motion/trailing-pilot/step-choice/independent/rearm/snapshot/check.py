"""Verify matched controls, paired snapshots, exposure and outcomes offline."""
from collections import Counter
from pathlib import Path
from statistics import mean

here = Path(__file__).resolve().parent


def indexed(path):
    return {line.split()[0]:line.split() for line in path.read_text().splitlines()}


old = indexed(here.parent.parent/'results.txt')
new = indexed(here.parent/'results.txt')
data = indexed(here/'results.txt')
pairs = [('P','U'),('Q2','W'),('D3','D4'),('E3','E4')]
assert list(data) == [k+d for pair in pairs for k in pair for d in '+-']
assert len((here/'results.txt').read_text().splitlines()) == 16
for name,z in data.items():
    key = name[:-1]
    assert len(z)==20 and len(z[-1])==16
    if key in ('P','U','Q2','W'):
        ref = old['O55T'+dict(P='2',U='1',Q2='4',W='3')[key]]
        assert ref[1]=='V' and ref[9]=='111'
        assert z[1][:2]==ref[5][3::2] and z[2:4]==ref[7:9]
        assert z[6:8]==[ref[16],ref[12]]
    if key not in ('U','W'):
        ref = new['O55'+key]
        assert ref[1]=='V' and ref[10]=='111'
        assert z[1][:2]==ref[6][1:4:2] and z[2:4]==ref[7:9]
        assert z[6:8]==[ref[14],ref[18]]
        if ref[5]=='R' and ref[4]=='2400':
            assert z[1][2]==ref[6][5] and z[4]==ref[9] and z[5]=='0'
    delay = 1800 if key in ('P','U','Q2','W') else 2400
    for status,t in zip(z[1],map(int,z[2:5]),strict=True):
        assert delay < t <= 8000 and (t==8000 or status=='F')
    totalR,totalC,r,s,f,ms,mf = map(int,z[6:13])
    assert totalR >= r >= 0 and totalC >= s >= ms >= 0 and f >= mf >= 0
    if int(z[3]) <= int(z[4]):
        assert ms==s
    if int(z[4]) <= int(z[3]):
        assert mf==f
for x,y in pairs:
    for d in '+-':
        a,b = data[x+d],data[y+d]
        assert a[13:] == b[13:]
        for i,j in ((6,8),(7,9)):
            assert abs((int(a[i])-int(a[j]))-(int(b[i])-int(b[j]))) <= 1
for key in data:
    if key.endswith('+') and data[key][1:-1] != data[key[:-1]+'-'][1:-1]:
        print('Mirror difference',key)
for label,pool in [('all',list(data.values())),('failed',[z for z in data.values() if z[1][1]=='F']),
                   ('saved',[z for z in data.values() if z[1][1]=='S'])]:
    print(label,Counter(z[1] for z in pool),'R S F matchedS matchedF mm',
          [round(mean(int(z[j]) for z in pool)/1000,4) for j in range(8,13)])
