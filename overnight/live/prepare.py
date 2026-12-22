import json,os,subprocess as sp,hashlib,re
from pathlib import Path
def git(*args): return sp.check_output(['git',*args]).decode().strip()
def digest(b): return hashlib.sha256(b).hexdigest()
p=Path(os.environ['P'])
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('rev-parse','HEAD')==base and not git('status','--porcelain','-uno')
print('Reviewed base',base,git('branch','--show-current'))
reg=Path(git('rev-parse','--git-common-dir'))/'football-research/holdouts.json'
rows=json.loads(reg.read_text())
hits=[r for r in rows if r['first']<9883000 and r['end']>9882000]
print('Shared ranges',len(rows),'overlaps',hits)
assert not hits
s=sp.run(['rg','--threads','1','--no-heading','-l','-g','*.{md,py,ts,json,mjs,txt,jsonl,csv}','-g','!**/live/**','-g','!**/.entire/**',r'(^|[^.0-9])9[_,]?882[_,]?[0-9]{3}([^0-9]|$)',p,'.'],text=True,capture_output=True)
assert s.returncode in [0,1],s.stderr
print('Seed range text matches:',s.stdout)
def patch(file,h,n):
    data=file.read_bytes()
    assert digest(data)==h
    paths={i.split(b' ')[2][2:].decode():i for i in re.split(b'(?m)(?=^diff --git )',data) if i}
    print(file.name,digest(data),len(paths),'files')
    assert len(paths)==n
    return paths
a=p/'encounter/encounter.patch'
b=p/'duel/duel.patch'
x=patch(a,'357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750',51)
y=patch(b,'b6b24bc5977e4957bfc6808d370cc8dd8b351a47cdb383c5b9fb377eabf90e7b',21)
seek='research/phase1/encounter/seek.mjs'
assert x.keys() & y.keys()=={seek} and x[seek]==y[seek]
print('Identical overlapping patch section',seek,digest(x[seek]))
assert not any(Path(n).exists() for n in set(x)|set(y) if n!='src/body/controller.ts')
for f,opt in [(a,[]),(b,['--exclude='+seek])]:
    git('apply','--check','--whitespace=error-all',*opt,f)
    git('apply','--whitespace=error-all',*opt,f)
    git('apply','--reverse','--check','--whitespace=error-all',*opt,f)
    print('Checked and applied',f.name,opt)
audit=json.loads((p/'duel/patch-audit.json').read_text())
for n,h in audit['fileDigests'].items(): assert digest(Path(n).read_bytes())==h
for n,i in (x|y).items():
    oid=re.search(b'(?m)^index [a-f0-9]+\\.\\.([a-f0-9]+)',i)[1].decode()
    b=Path(n).read_bytes()
    assert hashlib.sha1(b'blob %d\0'%len(b)+b).hexdigest().startswith(oid)
print('Verified',len(x|y),'Git blobs and',len(audit['fileDigests']),'duel hashes. Real index unchanged:',not git('diff','--cached','--raw'))
