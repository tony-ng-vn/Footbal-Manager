from pathlib import Path
import hashlib, json, os, subprocess, sys
C=Path(__file__).resolve().parent
E=C.parent
P=E.parent
S=P/'shoe'
def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def git(*args): return subprocess.check_output(['git','-c','core.fsmonitor=false',*args],text=True).strip()
def checked(root,file):
    paths={}
    for line in (root/file).read_text().splitlines():
        value,name=line.split('  ',1)
        paths[name]=value
    return paths
base=git('rev-parse','HEAD')
assert base=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('diff','--name-only')=='src/body/controller.ts' and not git('diff','--cached','--name-only')
print('Reviewed base',base)
pinned=json.loads((E/'freeze.json').read_text())
items=checked(E,'CHECKSUMS.sha256')
shoe=checked(S,'SHA256SUMS')
found={}
for origin,root,items2 in [('encounter',E,items),('frozen',Path('.'),pinned['files']),('external',E,pinned['evidence']),('shoe',S,{k:shoe[k] for k in ['shoe-increment.patch','bake.json.gz','freeze.json','HANDOFF.md']})]:
    failed=[]
    for name,value in items2.items():
        current=sha(root/name)
        found[origin+'/'+name]=current
        if current!=value: failed.append(name)
    print(origin,len(items2),'differences',failed)
    assert not failed
for name in ['CHECKSUMS.sha256','verification.txt','compute.jsonl','../receipts/duel-audit-final.json']:
    if (E/name).is_file(): found['extra/'+name]=sha(E/name)
assert sha(E/'encounter.patch')=='357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750'
assert sha(E/'replay/clips.jsonl.gz')=='aba172b07adea2cd167f89ea1cbda52666edba063b7e8cbdfdd2c2fde0d1bff0'
if (C/'original.json').exists():
    assert found==json.loads((C/'original.json').read_text())
else:
    with (C/'original.json').open('x') as f: json.dump(found,f,indent=2,sort_keys=True)
print('Pinned bytes',len(found))
if '--reserve' in sys.argv:
    holds=json.loads((Path(git('rev-parse','--git-common-dir'))/'football-research/holdouts.json').read_text())
    overlap=[r for r in holds if r['first']<9885000 and r['end']>9884000]
    print('Shared ranges',len(holds),'overlap',overlap)
    assert not overlap
    result=subprocess.run(['rg','--threads','1','--files-with-matches','-g','*.txt','-g','*.jsonl','-g','*.md','-g','*.json','-g','*.py','-g','*.ts','-g','*.mjs','-g','!**/encounter/clock/**','-g','!**/encounter-clock/**','-g','!**/node_modules/**','-g','!**/.entire/**',r'\b9_?884_?[0-9]{3}\b','.',str(P)],capture_output=True,text=True)
    print('Range matches',result.stdout,result.stderr)
    assert result.returncode in [0,1]
    audit=json.loads((P/'receipts/duel-audit-final.json').read_text())
    print('Audit',[(k,str(v)[:140]) for k,v in audit.items()])
