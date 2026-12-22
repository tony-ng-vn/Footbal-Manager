"""One GET only per missing object. Use a prior raw copy only after verifying it."""
import hashlib, json, os, subprocess, sys
from pathlib import Path
out=Path(__file__).parent
storage=out/'cache'
storage.mkdir(mode=0o700,exist_ok=True)
permits=json.loads((out/'metadata.json').read_text())
assert len(permits)==6 and sum(p['size'] for p in permits.values())<6_000_000
cache=json.loads((out/'cache.json').read_text())
for line in (out/'indexed-cache.txt').read_text().splitlines():
 if Path(line).name[:5] in permits:cache.setdefault(Path(line).name[:5],[]).append(line)
commit='f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf'
def sha(data):return hashlib.sha256(data).hexdigest()
def git(data):return hashlib.sha1(('blob '+str(len(data))+'\0').encode()+data).hexdigest()
for code in sys.argv[1:]:
 record=permits[code]
 name=code+'.soccer-kick-ball.bvh'
 assert record['path']=='CMU/'+code[:2]+'.kick-soccer-ball/'+name
 target=storage/name
 source=None
 for c in [target,*map(Path,cache.get(code,[]))]:
  if c.is_file() and c.stat().st_size==record['size'] and git(c.read_bytes())==record['sha']:
   source=c
   break
 if source is None:
  assert not target.exists(), 'Do not overwrite an unverified file'
  uri='https://raw.githubusercontent.com/adventuring/mocap/'+commit+'/'+record['path']
  with (storage/(code+'.requested')).open('x') as stamp:print(uri,file=stamp)
  subprocess.run(['curl','-qfsS','--proto','=https','--max-time','15','--max-filesize',str(record['size']),'-o',str(target),uri],check=True)
  source=target
 data=source.read_bytes()
 assert len(data)==record['size'] and git(data)==record['sha']
 if code in ('10_01','11_01'):assert sha(data) in Path('research/mocap/inspect.mjs').read_text()
 if target!=source:target.symlink_to(source)
 print(code,len(data),sha(data),'verified')
 (storage/(code+'.sha256')).write_text(sha(data)+'  '+name+'\n')
