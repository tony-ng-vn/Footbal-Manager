"""Seal fixed files and the pre-seal accounting prefix, then verify them offline."""
from pathlib import Path
from datetime import datetime, timezone
from hashlib import sha256
from urllib.parse import unquote
from subprocess import run
from collections import Counter
import gzip, json, re, sys
s=Path(__file__).resolve().parent
e=s/'evidence'
manifest=s/'SHA256SUMS'
ledger=s/'cpu.jsonl'
record=e/'charged-through-proof.jsonl'
account=e/'account.json'
saving=sys.argv[1:]==['--seal']
assert saving or sys.argv[1:]==['--check']
def digest(path):
    return sha256(path.read_bytes()).hexdigest()
def read(path):
    return json.loads(gzip.decompress(path.read_bytes()) if path.suffix=='.gz' else path.read_bytes())
def inventory():
    return sorted(f for f in s.rglob('*') if f.is_file() and f not in (ledger,manifest) and f.name!='.DS_Store')
def save(file,data):
    with file.open('xb') as f:f.write(data)
def receipt():
    rows=[json.loads(row) for row in record.read_text().splitlines()]
    assert all(r['wall']<35 and abs(r['charge']-max(r['cpu'],r['wall'],r.get('monitored',0))-.06)<.00011 for r in rows)
    assert [r['test'] for r in rows if r['test'].startswith('browser')]==['browser1','browser2']
    value=sum(r['charge'] for r in rows)
    assert value<157 and ledger.read_bytes().startswith(record.read_bytes())
    return dict(jobs=len(rows),chargedSeconds=round(value,4),childCPUSeconds=round(sum(r['cpu'] for r in rows),4),
         longestPayloadSeconds=max(r['wall'] for r in rows),maxBatchTTLSeconds=38,cpuLimitSeconds=165,
         maxChargedPayloadSeconds=157,wallLimitMinutes=108,ledgerDigest=digest(record),
         browserGuardSeconds=[r['monitored'] for r in rows if 'monitored' in r],
         failedPayloads=[r['test'] for r in rows if r['status']],
         noPayload=[str(f.relative_to(s)) for f in sorted(e.glob('*.txt')) if 'Insufficient time after admission' in f.read_text()],
         accounting='The log covers the admitted work up to sealing. Each charge uses the largest of elapsed, direct child CPU and monitored browser CPU, plus 0.06 s. Admission waits and the outer limiter are excluded. The live ledger continues after this snapshot.')
rows=read(s/'feedback.json')
assert len(rows)>=16 and [x['round'] for x in rows]==list(range(len(rows)))
assert all(all(r.get(k) for k in ['hypothesis','change','command','inputs','outcome','feedback','decision','next']) for r in rows)
for f in inventory():
    assert not f.is_symlink() and f.suffix not in ['.pyc','.tmp','.lock']
    if f.suffix in ['.json','.gz']:read(f)
    if f.suffix=='.sh':run(['bash','-n',str(f)],check=True)
links=0
for f in s.rglob('*.md'):
    data=f.read_text(encoding='ascii')
    for token in re.findall(r'\]\(([^)]+)\)',data):
        target=unquote(token.strip('<>').split('#')[0])
        if target.startswith('https://'):continue
        named=(f.parent/target).resolve()
        assert named.is_file() or (saving and named in [manifest,account,record]),(f,target)
        links+=1
    for cmd in re.findall(r'~~~sh\n(.*?)\n~~~',data,re.S):
        run(['bash','-n'],input=cmd,text=True,check=True)
for name,v in read(s/'patch-audit.json')['patches'].items():
    assert digest(s/name)==v['sha256']
assert read(s/'packaging.json')['final']==digest(s/'Inspect the pass.html')
assert [p.name for p in s.glob('*.html')]==['Inspect the pass.html']
tested=read(e/'proof2.json.gz')
final=read(e/'final.json.gz')
assert final['results']==tested['results'] and final['module']==tested['module']
assert final['page']==read(e/'held.json.gz')['page']==read(e/'bounds.json')['page']==read(s/'packaging.json')['final']
assert len(read(e/'comparisons.json'))==15
for name,n in [('final',21),('held',12)]:
    data=gzip.decompress((e/(name+'.json.gz')).read_bytes())
    assert len(json.loads(data)['results'])==n
    assert sha256(data).hexdigest()==read(e/(name+'-timing.json'))['sha']
assert Counter(row['kind'] for row in read(e/'bounds.json')['rows'])=={'hit':10,'other':2,'clear':4,'unresolved':6}
assert [v['key'] for v in read(e/'browser2/browser.json')['cases'] if not v['rawPass']]==['recovered']
assert [read(e/('browser'+i)/'browser.json')['profileRemoved'] for i in '12']==[True,True]
assert read(e/'stats.json')['falseLater']==15
assert read(e/'rim.json')['summary']['seenGaps']==18
assert 'All input, trace, patch and archive checks passed.' in (e/'verify.txt').read_text()
if saving:
    assert not any(f.exists() for f in [manifest,record,account])
    start=datetime.fromisoformat('2026-12-22T11:30:32+00:00')
    now=datetime.now(timezone.utc)
    assert start<now<datetime.fromisoformat('2026-12-22T13:17:00+00:00')
    save(record,ledger.read_bytes())
    details=dict(started=start.isoformat(),sealed=now.isoformat(),elapsedSeconds=round((now-start).total_seconds(),2),**receipt())
    save(account,(json.dumps(details,indent=2)+'\n').encode())
    save(manifest,''.join(digest(f)+'  '+str(f.relative_to(s))+'\n' for f in inventory()).encode())
info=read(account)
assert all(f.is_file() for f in [manifest,account,record])
assert all(info[k]==v for k,v in receipt().items())
paths=inventory()
assert manifest.read_text()==''.join(digest(f)+'  '+str(f.relative_to(s))+'\n' for f in paths)
run(['shasum','-a','256','--quiet','--check',manifest.name],cwd=s,check=True)
print('Verified',len(paths),'files,',sum(f.stat().st_size for f in paths),'bytes and',links,'local links.')
print('Manifest',digest(manifest))
print(json.dumps(info))
