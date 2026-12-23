import hashlib, io, json, subprocess, sys, tarfile, tempfile
from pathlib import Path
out=Path(__file__).resolve().parent
def run(*args,cwd=None,ok=(0,)):
    cmd=subprocess.run(args,cwd=cwd,capture_output=True)
    if cmd.returncode not in ok:
        raise RuntimeError((args,cmd.returncode,cmd.stderr.decode()))
    return cmd.stdout
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert run('git','rev-parse','HEAD').decode().strip()==base
assert sha(out.parent/'body.patch')=='d2bd1fef712bf9b896eef90c3ec14093d184173aec46d9702181ffb40e16658e'
prior=out.parent/'next-touch'/'next-touch.patch'
assert sha(prior)=='cb9006977117041419e52051cb51efbcad7600b1fe73a73b67cd39061e7a9417'
files=sorted(run('git','ls-files','--others','--exclude-standard','--','research/phase1/body').decode().splitlines())
assert len(files)==30 and all(Path(name).suffix in ('.md','.py') for name in files)
assert all(Path(f).read_bytes().isascii() for f in files)
frozen=json.loads((out/'frozen.json').read_text())
assert sha(out/'frozen.json')=='164c93a93b0329dcc4d9ee442f9809fc30a45e422dfe277857ee5cf0a927eb13'
assert sha(out/'extra-freeze.json')=='81d19e5c690322e073c3c9cc837a3723309c55d960114e9d497d6d3ffb593eb8'
late=json.loads((out/'extra-freeze.json').read_text())
assert sha(Path('research/phase1/body/brace/settling.py'))==late['source']
assert sha(out/'SETTLE.md')==late['protocol']
assert sha(out/'PROTOCOL.md')==frozen['protocol']
assert all(sha(Path(k))==v for k,v in frozen['source'].items())
assert all(sha(out/k)==v for k,v in frozen['development'].items())
patch=out/'brace.patch'
diffs={name:run('git','diff','--no-index','--binary','--full-index','--','/dev/null',name,ok=(1,)) for name in files}
prev=b''.join(piece for name,piece in diffs.items() if '/brace/' not in name)
assert prev==prior.read_bytes()
patch.write_bytes(prev+b''.join(piece for name,piece in diffs.items() if '/brace/' in name))
assert all(t not in patch.read_bytes() for t in (b'/Users/',b'/private/',b'.entire',b'skinned/'))
folder=Path(tempfile.mkdtemp(prefix='clean-',dir=out))
paths=['research/body','research/human-motion/receiving-pilot/pilot.py','research/human-motion/trailing-pilot/pilot.py','research/human-motion/trailing-pilot/step-choice/choice.py']
raw=run('git','archive','--format=tar',base,*paths)
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:') as tf:
    tf.extractall(folder,filter='data')
run('git','apply','--check','--whitespace=error',str(patch),cwd=folder)
run('git','apply','--whitespace=error',str(patch),cwd=folder)
for name in files:
    assert sha(Path(name))==sha(folder/name)
for name,digest in frozen['source'].items():
    assert sha(folder/name)==digest
record=dict(base=base,sha256=sha(patch),size=patch.stat().st_size,paths=files,prior_bytes_match=True,baseline_paths=paths,all_files_matched=True,frozen_unchanged=True,apply='passed')
(out/'patch-check.json').write_text(json.dumps(record,indent=2)+'\n')
(out/'clean-location.txt').write_text(folder.name+'\n')
print(len(files),sha(patch),patch.stat().st_size,folder)
