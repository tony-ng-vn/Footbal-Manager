from pathlib import Path
import json,sys,subprocess
out=Path(__file__).parent
commit='f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf'
metadata={}
for subject in ('10','11'):
 url='https://api.github.com/repos/adventuring/mocap/contents/CMU/'+subject+'.kick-soccer-ball?ref='+commit
 raw=subprocess.run(['curl','-qfsS','--proto','=https','--max-time','10',url],capture_output=True,check=True).stdout
 for e in json.loads(raw):
  id=e['name'][:5]
  if id not in ['10_01','10_02','10_03','10_05','10_06','11_01']:continue
  assert e['name']==id+'.soccer-kick-ball.bvh' and e['type']=='file'
  metadata[id]={k:e[k] for k in ['path','size','sha']}
  print(id,e['size'],e['sha'])
assert len(metadata)==6
print('Total bytes of all six',sum(m['size'] for m in metadata.values()))
(out/'metadata.json').write_text(json.dumps(metadata,indent=2)+'\n')
