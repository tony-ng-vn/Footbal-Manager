from pathlib import Path
from collections import Counter
files=list(Path(__file__).parent.glob('time-*.txt'))
totals=Counter()
for f in files:
 if not f.stat().st_size: continue
 for line in f.read_text().splitlines():
  key,value=line.split()
  totals[key]+=float(value)
print('Measured direct jobs',len(files),'wall excl slot wait',round(totals['real'],3),'s','CPU',round(totals['user']+totals['sys'],3),'s')
