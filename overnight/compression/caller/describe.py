import json,sys,itertools
from pathlib import Path
from collections import Counter
base=Path(__file__).parent
def rd(s):return json.loads((base/(s+'.json')).read_text())
def tab(lbl):
 for n in ['reference','solver','caller','both']:
  a=rd(lbl+'-'+n)
  print(lbl,n,'failures',len(a['failures']),'summary',a['summary'])
  if lbl=='anchors':
   for k in ['short','long','negative1176','stock1160','r91160','tangent','receding','opposed','late','frame']:
    r=a['detail'][k]
    print(k,r['raw'],r['groups'].__len__(),r['onsets'],r['sustained'],r['zero'],r['open'],r['wall'],r['maxRepeatedGap'],r['first']['x'],[(row[0],round(row[2],9)) for row in r['contacts']][:5])
  else:
   for k in ['early','later','pin','stock1160','r91160']:
    rows=[x for x in a['results'] if x['name'].endswith('-'+k)]
    print(k,len(rows),{c:sum(x[c] for x in rows) for c in ('raw','afterGap','onsets','sustained','open','zero','duplicates','noRoot')},Counter(x['groups'] for x in rows))
    print('high',[(x['name'],x['groups'],x['maxTimeError'],x['maxRepeatedGap']) for x in rows if x['groups']>=23][:8])
for l in sys.argv[1:]:tab(l)
