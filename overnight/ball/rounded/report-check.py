from pathlib import Path
import os,json,re,hashlib,datetime,subprocess
p=Path(__file__).parent
base=p.parents[1]
for file in ['HANDOFF.md','RESULTS.md','LIMITS.md','REPRODUCE.md','FREEZE.md']:
 t=(p/file).read_text(encoding='ascii')
 links=re.findall(r'\]\(([^)]+)\)',t)
 for link in links:
  if link.startswith('https:'):continue
  f=Path(re.sub(r':\d+$','',link))
  assert f.is_absolute() and f.exists(),(file,link)
 print(file,len(links),'links checked')
d=json.load(open(p/'feedback.json'))
assert [r['round']for r in d if isinstance(r['round'],int)]==[1,2,3,4]and d[-1]['round']=='validation'
assert not (p/'cases/src').is_symlink()
assert not (Path.cwd()/'node_modules').is_symlink()
assert all(not x.is_symlink()for x in p.rglob('*'))
assert all(re.fullmatch(r'[A-Za-z0-9._/-]+',str(f.relative_to(p)))for f in p.rglob('*'))
assert all(not v.is_file()or b'/Users/'not in v.read_bytes() for v in p.glob('*.patch'))
for name in ['qualified','repeat']:
 x=json.load(open(p/(name+'-cost.json')))
 print('timing',name,[(k['tag'],k['results'][0]['usEach'],k['results'][-1]['usEach'])for k in x['panels']])
for j in [0,1,2]:
 d=json.load(open(p/f'fresh-l{j}-live.json'))
 assert d[0]['name']=='stock'and d[-1]['name']=='unified'
 assert d[0]['sampleHash']==d[1]['sampleHash']==d[3]['sampleHash']
 assert d[2]['sampleHash']==d[4]['sampleHash']
 assert d[0]['summary']['high']==0
 assert not any(t['changeKinds']for t in d)
 print('holdout',d[0]['seed'],[(t['name'],t['summary']['raw'],t['summary']['powered'],t['summary']['peak']['peak'])for t in d])
print('historical test byte comparison and frozen counts checked by verify.py')
print('artifact regular files',sum(f.is_file() for f in p.rglob('*')))
rows=[r.split() for r in (p/'usage.tsv').read_text().splitlines()]
cost=sum(float(i[2])+float(i[3])for i in rows)
print('CPU seconds through preceding job',round(cost,4),'peak child MB',max(int(i[4])for i in rows)/1000000)
print('time UTC',datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'))
assert cost<155
