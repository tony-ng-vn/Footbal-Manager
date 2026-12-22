"""Check or reconstruct these exact overrides in ignored scratch. Never edit tracked files."""
import hashlib, json, os, subprocess, tempfile, shutil
from pathlib import Path
P=Path(os.environ['P']); O=P/'persistent'; C=P/'compression'
root=Path('artifacts/phase1/persistent')
freeze=json.loads((O/'FREEZE.json').read_text())
meta=json.loads((C/'PATCHES.json').read_text())
base=freeze['base']
def git(*args):return subprocess.check_output(['git',*map(str,args)])
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def contents(path):return {str(x.relative_to(path)):sha(x) for x in path.rglob('*.ts')}
assert base==meta['base']==git('rev-parse','HEAD').decode().strip()
assert not git('diff','--name-only',base,'--','src','tests')
assert git('check-ignore','artifacts/phase1/persistent/verified')
assert root.resolve()==Path.cwd()/'artifacts/phase1/persistent'
root.mkdir(parents=True,exist_ok=True)
deps=[O/'pairs.mjs',O/'cases.mjs',O/'PROTOCOL.md',P/'ball/rounded/witnesses.json',P/'receipts/pinch-ideal.json',C/'lab.mjs',C/'caller/trace.mjs',C/'stress.mjs',C/'angles.mjs']
assert {p.name:sha(p) for p in deps}==freeze['sources']
for k,a in meta['arms'].items():
    assert freeze['verifiedInputs'][k]==a['sha256']
    if a['file']:assert sha(C/a['file'])==a['sha256']
for key in ('full','solver','after-both'):
    patch=O/(key+'.patch')
    assert sha(patch)==freeze[key]['sha256'] and patch.stat().st_size==freeze[key]['bytes']
    if key!='after-both':git('apply','--check','--cached','--whitespace=error-all',patch)
assert freeze['after-both']['from']==meta['arms']['both']['sha256']
for folder in ('reference','solver','caller','both','single','verified','compare-delta'):
    if folder in meta['arms']:
        a=meta['arms'][folder]; patches=[C/a['file']] if a['file'] else []
    elif folder=='compare-delta':
        a=freeze['full'];patches=[C/meta['arms']['both']['file'],O/'after-both.patch']
    else:
        key='full' if folder=='verified' else 'solver'
        a=freeze[key];patches=[O/(key+'.patch')]
    with tempfile.TemporaryDirectory(dir=root,prefix='reconstruct-') as td:
        path=Path(td).relative_to(Path.cwd()) if Path(td).is_absolute() else Path(td)
        for name in a['files']:
            if not Path(name).exists():continue
            assert name.startswith('src/small-match/rules/')
            (path/name).parent.mkdir(parents=True,exist_ok=True)
            (path/name).write_bytes(git('show',base+':'+name))
        initial=contents(path)
        args=['apply','--no-index','--whitespace=error-all','--directory='+str(path)]
        for p in patches:git(*args,'--check',p);git(*args,p)
        assert contents(path)==a['files'],folder
        if folder!='compare-delta':
            target=root/folder
            if not target.exists():shutil.copytree(path,target)
            assert contents(target)==a['files'],folder
        for p in reversed(patches):git(*args,'--reverse',p)
        assert contents(path)==initial
        print(folder,len(a['files']),'files verified, patches reversible')
guards=lambda file:[l.strip() for l in file.read_text().splitlines() if '++impacts >' in l or 'impacts = 0' in l]
contact=Path('src/small-match/rules/contact.ts')
assert guards(contact)==guards(root/'verified'/contact)==freeze['guards']
print('Frozen recipe, inputs, two checks at 24 and initial counter verified.')
