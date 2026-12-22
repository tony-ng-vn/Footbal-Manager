"""Package the already frozen sources and check both directions without staging."""
import hashlib,json,subprocess,sys
from pathlib import Path

out = Path(__file__).resolve().parent
check = '--check' in sys.argv
lock = json.loads((out/'frozen.json').read_bytes())['signature']
def sha(data): return hashlib.sha256(data).hexdigest()
def git(*args): return subprocess.check_output(['git',*args])
def paths(file):
    return [line.split('\t')[-1] for line in git('apply','--numstat',str(file)).decode().splitlines()]

assert git('rev-parse','HEAD').decode().strip()==lock['head']
assert git('diff','--cached','--name-only')==b''
git('diff','--check')
src = out.parent/'validation/acceptance/full.patch'
original=src.read_bytes()
assert sha(original)==lock['source']
lab=Path('research/phase1/expose')
assert sorted(str(name) for name in lab.rglob('*') if name.is_file()) == sorted(lock['lab'])
parts=[]
for file, expected in sorted(lock['lab'].items()):
    assert sha(Path(file).read_bytes()) == expected
    part=subprocess.run(['git','diff','--no-index','--binary','--','/dev/null',file],capture_output=True)
    assert part.returncode==1 and not part.stderr,part.stderr
    assert part.stdout.startswith(b'diff --git a/research/phase1/expose/')
    assert b'/Users/' not in part.stdout
    parts.append(part.stdout)
delta = b''.join(parts)
for filename,content in [('after-input.patch',delta),('full.patch',original+delta)]:
    target=out/filename
    if not check and not target.exists(): target.write_bytes(content)
    assert target.read_bytes()==content
    git('apply','--check','--cached','--whitespace=error-all',str(target))
    git('apply','--check','--reverse',str(target))
    print(filename,len(content),'bytes',len(paths(target)),'paths',sha(content))
    print('Forward on clean index and reverse on current tree passed')
assert paths(out/'full.patch')==paths(src)+sorted(lock['lab'])
actual=git('diff','--name-only').decode().splitlines()+git('ls-files','--others','--exclude-standard','research/phase1').decode().splitlines()
assert sorted(paths(out/'full.patch'))==sorted(actual)
assert git('diff','--cached','--name-only')==b''
print('No staged edits. Supplied patch is byte-identical at the start of full.patch.')
for name in paths(out/'full.patch'): print(name)
