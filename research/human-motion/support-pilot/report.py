"""Check pair alignment and emit compact tables."""
from pathlib import Path
import sys
import numpy as np
from pilot import panel

root = Path(sys.argv[1])
traces = []
def read(g,n):
    rows = {}
    for line in (root/f'{g}{n}').read_text().splitlines():
        tag,*a = line.split()
        if tag=='C':
            name = a[0]
            case = tuple(map(float,a[1:]))
        if tag=='R':
            assert name not in rows
            rows[name] = case,a[0],a[1],np.array(a[2:],float)
        if tag=='T':
            t = int(a[0])
            if n and name!='D24':
                continue
            if t in ([0,100,200,350,600] if name in ('D22','D23','D24','D25')
                     else [0,350] if name in ('D26','D28','D30','D32','D35') else []):
                traces.append([name+str('bc'[n]),t,*[round(float(v),1) for v in a[1:]]])
    return rows


def fmt(v):
    return '/'.join(f'{x:.2f}' for x in v)


print('id ms X Y grip% B slip/air/rms C slip/air/rms')
groups = {}
for g in 'DVH':
    b,c = read(g,0),read(g,1)
    assert len(b)==len(c)==len(list(panel(g)))
    for i,case in enumerate(panel(g)):
        key = g+str(i)
        t,x,y,gr = case
        assert b[key][:2]==c[key][:2] and b[key][0]==case
        _,_,s,u = b[key]
        _,_,r,v = c[key]
        print(key,*case,s,fmt(u),r,fmt(v))
        a,h = s=='S',r=='S'
        typ = 'Q' if not y else 'L' if not x else 'B' if x<0 else 'F'
        for k in [g+typ+str(gr)]+([g+'all',g+str(gr)] if y else []):
            groups.setdefault(k,[]).append([a,h,s[0]=='F',r[0]=='F',h>a,a>h,*u,*v])

print('group n stableB/C fellB/C +/- meanB meanC')
for k,items in groups.items():
    z = np.array(items)
    print(k,len(z),*z[:,:6].sum(0).astype(int),fmt(z[:,6:9].mean(0)),fmt(z[:,9:].mean(0)))
    if k[1:] in ('all','85','40'):
        shared = z[z[:,0]*z[:,1]>0,6:]
        if len(shared):
            u,v = shared.mean(0).reshape(2,3)
            print(' shared',len(shared),fmt(u),fmt(v), 'costOK',all(v<=1.1*u))
print('id ms pitch rate Hxyz vx x xp lo hi L R slip corr ankleLR')
for row in traces:
    print(*row)

print('id earlyV rear250 rear450')
for n in range(2):
    for line in (root/f'D{n}').read_text().splitlines():
        tag,*a = line.split()
        if tag=='C':
            name,rows = a[0],[]
        if tag=='T':
            rows.append(list(map(float,a)))
        if tag=='R' and rows:
            t,_,_,_,h,_,v,_,xp,lo,*rest = np.array(rows).T
            assert np.array_equal(t,np.arange(-2,702,2))
            early = (v+1000*h/(75*.99))[(t>=0)&(t<100)].mean()
            def rear(i,j):
                return 2*np.sum((t>=i)&(t<j)&(xp<lo))
            if not n or 22<=int(name[1:])<=25:
                print(name+'bc'[n],round(early,1),rear(250,450),rear(450,700))
