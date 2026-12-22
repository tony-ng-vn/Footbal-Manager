import json,hashlib,re,os
from pathlib import Path
base=Path(__file__).resolve().parent
files={}
for line in (base/'study.sha256').read_text().splitlines():
 h,f=line.split('  ',1)
 assert hashlib.sha256((base/f).read_bytes()).hexdigest()==h,f
 files[f]=h
lab=Path(os.environ['L']).resolve()
assert (lab/'PROTOCOL.md').read_bytes()==(base/'PROTOCOL.md').read_bytes()
for name in ('HANDOFF.md','diagnosis.md','validation.md','PROTOCOL.md','README.md','FROZEN.md'):
 origin=lab if name in ('PROTOCOL.md','README.md') else base
 body=(origin/name).read_text(encoding='ascii')
 links=re.findall(r'\]\(([^)]+)\)',body)
 for url in links:
  if url.startswith('https://'):continue
  assert (origin/url.removeprefix('file://')).is_file(),(name,url)
 print(name,len(links),'links, local targets OK')
assert files['changes.patch'] in (base/'HANDOFF.md').read_text()
assert json.loads((base/'report.json').read_text())['paired']['altered']['results']['first']['threatened']==[[9878101,66,'away-10'],[9878111,66,'away-10']]
assert len(json.loads((base/'feedback.json').read_text()))==20
print(len(files),'saved file hashes checked')
