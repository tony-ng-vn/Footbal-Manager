"""Seal the complete evidence directory, including the final budget reserve."""
from pathlib import Path
import datetime, hashlib, json, os, re, resource, subprocess, time
M=Path(__file__).resolve().parent
checkout=Path.cwd()
os.chdir(M)
resource.setrlimit(resource.RLIMIT_CPU,(2,2))
now=datetime.datetime.now(datetime.timezone.utc)
assert now<datetime.datetime(2026,12,22,13,18,tzinfo=datetime.timezone.utc)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(name):return json.loads((M/name).read_bytes())
def members():
    return sorted([p for p in M.rglob('*') if p.is_file() and p.name!='SHA256SUMS'])
manifest=M/'SHA256SUMS'
assert not manifest.exists()
assert all(not p.is_symlink() for p in M.rglob('*'))
assert not list(M.glob('recheck.*')) and not list(M.glob('*.tmp'))
for name in ['CHECKS.md','HANDOFF.md','AUDIT.md','protocol.md','tests-plan.md','feedback.json']:
    source=(M/name).read_text(encoding='ascii')
    for target in re.findall(r'\]\(([^)]+)\)',source):
        if not target.startswith('https://'):assert (M/target).is_file() or target=='SHA256SUMS',(name,target)
assert len(read('feedback.json'))>=11
assert len(read('validation.json')['cases'])>=3
for name,meta in read('patch-proof.json')['patches'].items():assert sha(M/name)==meta['sha256']
ledger=M/'cpu.jsonl'
prior=[json.loads(line) for line in ledger.read_text().splitlines()]
used=round(sum(x['charge'] for x in prior),4)
assert len(set(x['job'] for x in prior))==len(prior)
assert used+3<=135 and max([x.get('wall',0) for x in prior])<=28.5
assert time.time()-float(os.environ['MESH_SEAL_START'])<28.5,'Deferred for a longer slot.'
entry=dict(job='seal',utc=now.isoformat(),charge=3,
           comment='Reserved for final checksum pass, replay verifier and independent shasum verification including guard startup. No later ledger writes.')
with ledger.open('a') as f:print(json.dumps(entry),file=f)
names=members()
content=''.join(sha(p)+'  '+str(p.relative_to(M))+'\n' for p in names)
with manifest.open('x') as f:f.write(content)
assert len(names)==len(manifest.read_text().splitlines()) and names==members()
for row in manifest.read_text().splitlines():
    h,path=row.split('  ',1)
    assert sha(M/path)==h,path
subprocess.run(['/usr/bin/shasum','-a','256','--check','--status','SHA256SUMS'],check=True)
env=dict(os.environ,M=str(M),T='research/phase1/mesh')
verify=subprocess.run(['bash',str(M/'replay-body.sh'),'verify'],cwd=checkout,env=env,stdout=subprocess.PIPE,check=True)
assert b'Verified 6 results' in verify.stdout and b'local links passed.' in verify.stdout
assert content==manifest.read_text() and members()==names
print('Replay verification after hashing passed.')
print('Verified SHA256SUMS twice using hashlib and shasum.',len(names),'files,',sum(p.stat().st_size for p in names),'bytes.')
print('Manifest SHA256',sha(manifest))
print('Charges through final measurement',used,'plus 3 seconds reserved for sealing. Conservative total',round(used+3,4))
