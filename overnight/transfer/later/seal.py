"""Seal stable local research evidence only. Never modify a prior receipt."""
from pathlib import Path
import hashlib,json,os,re
D=Path(os.environ['D'])
manifest=D/'SHA256SUMS'
omitted={'SHA256SUMS','cpu.jsonl','checks/seal.txt'}
proof=json.loads((D/'effective-proof.json').read_bytes())
def sha(p):return hashlib.sha256((D/p).read_bytes()).hexdigest()
assert sha('effective-proof.json')=='7765cabd5b9758a74474dac3311c5ab680695a5162e3f85838a6af15ef8cec97'
hashes={str(p.relative_to(D)):sha(p) for p in sorted(D.rglob('*')) if p.is_file() and str(p.relative_to(D)) not in omitted}
for p in ['HANDOFF.md','AUDIT.md']:
    t=(D/p).read_text('ascii')
    for url in re.findall(r'\]\(([^)]+)\)',t):
        assert url.startswith('https://') or url=='SHA256SUMS' or (D/url).is_file(),url
audit=(D/'AUDIT.md').read_text()
for value in [proof['source']['base'],proof['source']['effectiveTree'],proof['source']['effectiveSha256'],proof['source']['priorSha256'],proof['source']['afterTransferTree'],proof['repeats']['fresh']['mapSha256'],proof['freezeSha256']]:assert value in audit,value
for p,d in proof['source']['patches'].items():assert d['sha256'] in audit and hashes[p]==d['sha256']
for p,h in proof['otherEvidence'].items():assert hashes[p]==h,p
for f in proof['repeats'].values():
    for p,h in f['files'].items():assert hashes[p]==h,p
for p,v in json.loads((D/'previous.json').read_bytes())['archive'].items():assert sha('../'+p)==v,p
assert len(proof['sameIntervalCandidates'])==6
assert all(r['reader']=='marker' and r['strict']=='limb' for r in proof['sameIntervalCandidates'])
rows=[json.loads(l) for l in (D/'cpu.jsonl').read_text().splitlines()]
print('Before this job, measured child CPU',round(sum(r.get('cpu') or 0 for r in rows),4),'plus 6 s reserved for the interrupted check. Total conservative charge',round(sum(r['charge'] for r in rows),4))
payload=''.join(h+'  '+p+'\n' for p,h in hashes.items())
if manifest.exists():assert manifest.read_text()==payload
else:
    with manifest.open('x') as f:f.write(payload)
for line in manifest.read_text().splitlines():
    h,p=line.split('  ',1);assert sha(p)==h,p
print(len(hashes),'stable files, links, repeat maps, prior evidence, documented hashes and archive digests checked. SHA256SUMS',sha(manifest))
