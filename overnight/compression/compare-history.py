import json,math
from pathlib import Path
main=Path(__file__).parent
load=lambda p:json.loads((main/(p+'.json')).read_text())
for key in ['ss','sw','rs','rw']:
 row=load('h-'+key)
 s=row['summary']
 print(key,s['all'],round(s['ballK'],5),round(s['footK'],5),round(s['dK'],5),round(s['drive'],5),s['crossings'])
 print('step fraction speedX speedY spinZ id initial separation / post separation / N / gap mm / kind')
 for g in row['groups']:
  v=g['b']['velocity'];w=g['b']['spin']
  print(g['step'],round(g['u'],6),*[round(q,5) for q in (v['x'],v['y'],w['z'])],*[f"{c['id']} "+' '.join(str(round(q,5)) for q in (c['u0'],c['u1'],c['Jn'],c['gap']*1000))+f" {c['cause']}" for c in g['loads']])
for name in ['stock','work']:
 rows=load('steps-'+name)
 for x in rows['saved']:
  if x['step']==1160:print(name,x['source'],'1160',x['summary']['crossings'])
 for t in ['staggered','late','frame']:
  item=rows['records'][t]
  print(name,t,item['summary']['crossings'])
  for g in item['groups']:
   print(g['u'],g['b']['velocity'],[(c['id'],c['gap'],c['u0'],c['u1'],c['Jn']) for c in g['loads']],g['unused'] and g['unused'][0]['Jn'])
