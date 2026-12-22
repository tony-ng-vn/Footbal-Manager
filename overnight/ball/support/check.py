# Integrity and consistency checks. Does not run any simulations or edit the tree.
from pathlib import Path
import csv, gzip, json, hashlib, re, subprocess, io, os
root=Path.cwd()
p=Path(__file__).parent
pin='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
def git(*args):return subprocess.run(['git',*args],check=True,stdout=subprocess.PIPE).stdout
assert git('rev-parse','HEAD').decode().strip()==pin
assert not git('diff','--cached','--name-only')
assert not git('diff',pin,'--','src/small-match/rules/compression.ts')
assert not git('diff','--check')
def get(name):return json.loads((p/name).read_text())
def data(f):
 if f.is_file():return f.read_bytes()
 return gzip.decompress(Path(str(f)+'.gz').read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
for file in ['ball.patch','height-only.patch']:
 git('apply','--cached','--check','--whitespace=error-all',str(p/file))
 print(file,sha((p/file).read_bytes()))
 assert b'/Users/' not in (p/file).read_bytes()
git('apply','--check','--reverse',str(p/'ball.patch'))
refs=get('trace-files.json')
for r in refs:
 b=data(p/r['name'])
 assert len(b)==r['bytes'] and sha(b)==r['sha256']
print('checked complete raw archives',len(refs))
for r in (p/'freeze.sha256').read_text().splitlines():
 h,name=r.split('  ',1)
 assert sha(Path(name).read_bytes())==h
print('frozen checksums',(p/'freeze.sha256').read_text().count('\n'))
doc=(p/'HANDOFF.md').read_text('ascii')
links=re.findall(r'\]\((/[^)]+)\)',doc)
for x in links:assert Path(x).is_file(), x
assert not re.search(r'@(OUT|BASE|REPO)@',doc)
assert ';' not in doc
print('handoff links checked',len(links))
feedback=get('feedback.json')
assert [r['round'] for r in feedback if isinstance(r['round'],int)]==list(range(1,22))
assert len(set(r['round'] for r in feedback))==len(feedback)
print('feedback entries',len(feedback))
for path in ['tests/boot-contact.test.ts','research/phase1/ball/controls.mjs','research/phase1/ball/replay.mjs']:
 assert (p/'r9'/'inherited'/path).read_bytes()==(p/'r9'/Path(path).name).read_bytes()
assert (p.parent/'HANDOFF.md').exists() and (p.parent/'round9.diff').exists()
git('apply','--cached','--check',str(p.parent/'ball.patch'))
assert (p/'chosen/boot-contact.test.ts').read_bytes()==(root/'tests/boot-contact.test.ts').read_bytes()
r=get('results.json')
for x in r['anchor']:
 assert x['episodes']==(4 if x['prefix']=='stock' else 5)
 assert x['raw']==(15 if x['prefix']=='stock' else 34)
 assert x['peak']==(15 if x['prefix']=='stock' else 27)
 assert x['peakOnsets']==(4 if x['prefix']=='stock' else 2)
assert len(get('burst-starts.json')['saved'])==8
with (p/'impulses.csv').open() as f:rows=list(csv.DictReader(f))
assert len(rows)==294
for model in set(r['solver'] for r in rows):
 for side in ['stock','r9']:
  a=[r for r in rows if r['prefix']==side and r['solver']==model]
  assert len(a)==(15 if side=='stock' else 34)
  assert sum(int(r['new_episode']) for r in a)==(4 if side=='stock' else 5)
  assert sum(int(r['in_peak100ms']) for r in a)==(15 if side=='stock' else 27)
assert len(set(r['solver'] for r in rows))==6
print('all six paired impulse ledgers',len(rows))
names=[l.split()[0] for l in (p/'identical.txt').read_text().splitlines() if l.endswith(' identical')]
assert len(names)==22
for name in names:
 alt=name.replace('fresh-','again-').replace('chosen-dev','again-dev')
 assert data(p/name)==data(p/alt),name
print('byte-identical pairs checked after archival',len(names))
a=r['oracle'][0]['primary'][2:]
assert [sum(x[k] for x in a) for k in ['cases','expected','rescues','baselineFalse','misses','false','gapOver1um','splitLoss','mirrorErrors']]==[768,418,114,7,0,0,0,0,0]
assert sum(x['failed']+x['mirrors'] for x in next(d['checks'] for d in r['height'] if d['model']=='chosen'))==0
a=next(d for d in r['motor'] if d['model']=='chosen')
assert a['identical']==72 and a['raw']==1010
assert sum(x['aboveCompliance'] for x in r['squeeze'] if x['model']=='chosen')==2
assert len([r for r in (p/'unobserved.log').read_text().splitlines() if r.startswith(('stock ','chosen ','r9 '))])==18
assert (p/'chosen-typecheck.txt').read_text()==''
for model,passed in [('chosen',68),('chosen-applied',10),('minimal-applied',4)]:
 out=(p/(model+'-tests.txt')).read_text()
 assert 'pass '+str(passed) in out and 'fail 0' in out
print('test receipts, holdout, original inheritance and patch reversal verified')
