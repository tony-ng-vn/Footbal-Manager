"""Rebuild a compact local verification archive without changing the game checkout."""
from pathlib import Path
import hashlib,json,subprocess as sp,tempfile,sys,zipfile,io
r=Path(__file__).resolve().parent
p=r.parent
def H(b):return hashlib.sha256(b).hexdigest()
def read(f):return json.loads(f.read_bytes())
def jsonl(f):return [json.loads(s) for s in f.read_text().splitlines() if s]
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
patches={'Joint.patch':'9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7','candidate.patch':'2229b05eca02ff3f4fadda3f88d706d28cdd19dec66a41ce63cac52c6974b224'}
def kit():
 g=read(r/'guide-4.json')
 assets={'check.py':(r/'travel-check.py').read_bytes(),'README.md':(r/'travel-readme.md').read_bytes(),'verify.py':(p/'cloud/verify.py').read_bytes()}
 assert H(assets['verify.py'])=='d594c4b186272360766b4b899c761e6d25b8602777448eeccf46043b6c58f95d'
 for name,h in patches.items():
  f=(p/'candidate' if name=='candidate.patch' else p)/name
  assert H(f.read_bytes())==h
  assets[name]=f.read_bytes()
 for name in ('Player Lab.html','Player Lab - Original.html'):
  contents=(p/'candidate'/name).read_bytes()
  assert H(contents)==g['files']['candidate/'+name]
  assets[name]=contents
 assert read(Path('node_modules/three/package.json'))['version']=='0.187.0'
 terms=sp.check_output(['git','show',base+':research/mocap/locomotion.md']).decode().splitlines()
 notices=[s[2:] for s in terms if s.startswith('> ') and ('motion capture data' in s or 'resell this data' in s or 'mocap.cs.cmu.edu' in s)]
 assert len(notices)==3
 txt='Motion data\n\n'+'\n'.join(notices)+'\n\nSource record: research/mocap/locomotion.md at '+base+'\n\nThree.js 0.187.0\n\n'+Path('node_modules/three/LICENSE').read_text().replace(chr(169),'(c)')
 assert txt.isascii()
 assets['NOTICE.txt']=txt.encode()
 logs=jsonl(r/'portability-joint-short-1.jsonl')
 keys=('seconds','seed','actors','tick','events','score','eventHash','coachHash','finalHash')
 assert logs[0]['base']==base and logs[0]['patches']==[dict(name='Joint.patch',sha256=patches['Joint.patch'])] and logs[-1]['status']=='passed'
 results={}
 for row in logs:
  if row.get('stage')!='candidate':continue
  x=row['result'];results['15-'+str(x['seed'])]={k:x[k] for k in keys}
 assert len(results)==2
 for s in [83167,2201,2202,2203,2204,2205]:
  q=r/'full'/'joint'/str(s)
  x=read(q/'summary.json')
  assert x['tick']==108000 and x['seed']==s and x['eventHash']==read(q/'passed.json')['event_sha256']
  assert x['coachHash']==H((q/'changes.json').read_bytes())
  x.update(actors=22,seconds=5400)
  results['5400-'+str(s)]={k:x[k] for k in keys}
 ref=read(r/'joint-official.json')
 assert ref['verified'] and all(results['5400-83167'][k]==ref['result'][k] for k in keys)
 assets['expected.json']=(json.dumps(dict(base=base,patches=patches,results=results),indent=2)+'\n').encode()
 assert all(not any(pattern in b for pattern in (b'/Users/',b'/private/tmp/',b'.entire/',b'-----BEGIN PRIVATE')) for b in assets.values())
 assets['SHA256SUMS']=''.join(H(b)+'  '+n+'\n' for n,b in sorted(assets.items())).encode()
 archive=io.BytesIO()
 with zipfile.ZipFile(archive,'w') as z:
  for n,b in sorted(assets.items()):
   assert Path(n).name==n
   zi=zipfile.ZipInfo('football-check/'+n,date_time=(2026,12,22,0,0,0))
   zi.external_attr=0o100644<<16
   z.writestr(zi,b,compress_type=zipfile.ZIP_DEFLATED,compresslevel=5)
 archive.seek(0)
 with zipfile.ZipFile(archive) as z:
  assert z.testzip() is None and all(z.read('football-check/'+n)==b for n,b in assets.items())
 return archive.getvalue(),assets
if __name__=='__main__':
 data,a=kit();file=p/'Football verification.zip'
 if '--write' in sys.argv:
  with file.open('xb') as f:f.write(data)
  with (p/'NOTICE.txt').open('xb') as f:f.write(a['NOTICE.txt'])
 if '--write' in sys.argv or '--read' in sys.argv:
  assert data==file.read_bytes() and (p/'NOTICE.txt').read_bytes()==a['NOTICE.txt']
 print(len(data),H(data),len(a),'entries verified')
