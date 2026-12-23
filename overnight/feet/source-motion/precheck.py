from pathlib import Path
import hashlib,json,sys
here=Path(__file__).parent
root=Path.cwd()
home=Path.home()
frozen=here.parent/'follow-through'
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def snapshot():
 files=[*filter(Path.is_file,frozen.rglob('*')),*filter(Path.is_file,here.parent.glob('*')),*(p for p in (root/'research/phase1/feet').glob('*') if p.is_file()),root/'src/body/controller.ts']
 for line in (frozen/'frozen.sha256').read_text().splitlines():
  sha,path=line.split('  ')
  p=root/path
  assert digest(p)==sha,p
  files.append(p)
 assert digest(frozen/'feet.patch')=='3a0118596ed1c6371522a02dba4c9dc96265e4de3badd937fa5d2fd2668976e5'
 return {str(p):digest(p) for p in sorted(set(files))}
m=snapshot()
before=here/'unchanged.json'
if before.exists():
 assert json.loads(before.read_text())==m
 print('All original files unchanged',len(m))
 sys.exit(0)
before.write_text(json.dumps(m,indent=1)+'\n')
print('Original file fingerprints',len(m))
cache={}
folders=[root,home/'Desktop/Footbal-Manager',home/'.t3/projects/Footbal-Manager',*list((home/'.t3/worktrees/Footbal-Manager').glob('*'))]
probe=[folder/'artifacts'/n for folder in folders for n in ['mocap','locomotion']]
for parent in (home/'Downloads',home/'Desktop',home/'.cache'):
 probe+=[parent,parent/'mocap',parent/'CMU',parent/'mocap/CMU',*list(parent.glob('Football-*/mocap'))]
probe+=list(here.parents[1].glob('*/mocap'))+list(here.parents[1].glob('*/artifacts/mocap'))
for d in probe:
 if not d.is_dir():continue
 for s in ['10_01','10_02','10_03','10_05','10_06','11_01']:
  name=s+'.soccer-kick-ball.bvh'
  for p in [d/name,d/(s[:2]+'.kick-soccer-ball')/name]:
   if p.is_file():cache.setdefault(s,[]).append(str(p))
print('Found',cache)
(here/'cache.json').write_text(json.dumps(cache,indent=2)+'\n')
