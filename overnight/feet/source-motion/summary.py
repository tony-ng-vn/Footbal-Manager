from pathlib import Path
import json,sys
folder=Path(__file__).parent
for filename in sys.argv[1:]:
 data=json.loads((folder/filename).read_text())
 for side in ('Right','Left'):
  for marker in ('ankle','toe'):
   for k,rows in data[side][marker].items():
    print(side[0],marker,k, 'm/s,brake,post,centre',*[','.join(str(round(r[f],2)) for f in ['speed','brake','postBrake','centre']) for r in rows])
