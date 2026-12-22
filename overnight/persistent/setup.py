from pathlib import Path
import json,hashlib,subprocess,os,re
P=Path(os.environ['P'])
C=P/'compression'
O=P/'persistent'
root=Path('artifacts/phase1/persistent')
data=json.loads((C/'PATCHES.json').read_text())
def git(*args):return subprocess.check_output(['git',*map(str,args)])
def sha(data):return hashlib.sha256(data).hexdigest()
assert git('rev-parse','HEAD').decode().strip()==data['base']
assert not git('diff','--name-only',data['base'],'--','src','tests')
reg=Path(git('rev-parse','--git-common-dir').decode().strip())/'football-research/holdouts.json'
ranges=json.loads(reg.read_text())
assert all(x['first']>=9874000 or x['end']<=9873000 for x in ranges)
print('Registry',len(ranges),'non-overlapping prior intervals')
print('motion file',re.findall(r'.{0,8}9873\d{3}.{0,8}',Path('research/human-motion/experiment-a/motion.json').read_text()))
for variant in ['reference','solver','caller','both','work']:
  arm=data['arms']['both' if variant=='work' else variant]
  d=root/variant
  if variant=='work' and d.exists():
    print('Work variant exists, unchanged')
    continue
  if not d.exists():
    for file in data['arms']['reference']['files']:
      target=d/file
      target.parent.mkdir(parents=True,exist_ok=True)
      target.write_bytes(git('show',data['base']+':'+file))
    if arm['file']:
      diff=C/arm['file']
      assert sha(diff.read_bytes())==arm['sha256']
      git('apply','--no-index','--whitespace=error-all','--directory='+str(d),diff)
  for file,digest in arm['files'].items():
    assert digest==sha((d/file).read_bytes()),file
  print(variant,arm['sha256'],'OK')
path=C/'caller/pressure-both.json'
ideal=json.loads((P/'receipts/pinch-ideal.json').read_text())
assert sha(path.read_bytes())==ideal['source']
assert len(ideal['trace'])==24 and len(ideal['grid'])==60
print('Ideal',ideal['example'],ideal['limiting_speed'],'all grid entries',len(ideal['grid']))
