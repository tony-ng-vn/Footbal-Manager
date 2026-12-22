from pathlib import Path
import json,hashlib,os,subprocess,sys
D=Path(os.environ['D'])
O=D.parent
E=O.parent
L=Path(os.environ['L'])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
git=lambda *a:subprocess.check_output(['git',*a],text=True).strip()
base=git('rev-parse','HEAD')
assert base=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('diff','--name-only',base)=='' and git('diff','--cached','--name-only')==''
sources=json.loads((O/'freeze.json').read_text())['sources']
for p,h in sources.items(): assert sha(Path(p))==h,p
archive={}
for line in (O/'SHA256SUMS').read_text().splitlines():
    h,p=line.split('  ',1); assert sha(O/p)==h,p
    archive[p]=h
for p in ('cpu.jsonl','SHA256SUMS','checks/manifest.txt'): archive[p]=sha(O/p)
print(base, len(archive),'prior artifacts verified,',len(sources),'prior source files')
q=json.loads((E/'shoe/r9.json').read_text())
for e in q:
    if e['name'].startswith('9868800') or e['name'].startswith('9868824'):
        print(e['name'],[(k,(v or {}).get('name'),(v or {}).get('step')) for k,v in e.items() if k in ('old','first')])
print('Versions',subprocess.check_output(['node','--single-threaded','-v'],text=True).strip())
reserve=Path(git('rev-parse','--git-common-dir'))/'football-research/holdouts.json'
holds=json.loads(reserve.read_text())
assert all(t['first']>=9895000 or t['end']<=9894000 for t in holds)
print(len(holds),'protected ranges disjoint')
if not (D/'previous.json').exists():
    print('Scan for other uses before generation',flush=True)
    r=subprocess.run(['rg','--threads','1','-l',r'(^|[^0-9])9[_, ]?894[_, ]?[0-9]{3}([^0-9]|$)','-g','*.md','-g','*.py','-g','*.mjs','-g','*.ts','-g','*.sh','-g','plan*.json','-g','freeze*.json','-g','protocol*.json','--max-filesize','900K','research','src','tests','simulation-engine','docs',str(E)])
    assert r.returncode in [0,1]
    with (D/'previous.json').open('x') as f: print(json.dumps(dict(archive=archive,sources=sources),indent=2),file=f)
else: assert json.loads((D/'previous.json').read_text())==dict(archive=archive,sources=sources)
print('Original tree pins and archive match.')
