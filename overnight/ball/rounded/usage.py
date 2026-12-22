from pathlib import Path
p=Path(__file__).parent
u=[r.split() for r in (p/'usage.tsv').read_text().splitlines()]
print('jobs',len(u),'child user+system with measure.py',round(sum(float(a[2])+float(a[3]) for a in u),3),'peak MB',max(int(a[4]) for a in u)/1000000)
