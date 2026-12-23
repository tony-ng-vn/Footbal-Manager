import hashlib, io, json, subprocess, sys, tarfile, tempfile
from pathlib import Path
out=Path(__file__).parent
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
files=sorted(run('git','ls-files','--others','--exclude-standard','--','research/phase1/body').decode().splitlines())
assert len(files)==16 and all(Path(name).suffix in ('.md','.py') for name in files)
assert all(Path(f).read_bytes().isascii() for f in files)
frozen=json.loads((out/'frozen.json').read_text())
assert sha(out/'PROTOCOL.md')==frozen['protocol']
assert all(sha(Path(k))==v for k,v in frozen['source'].items())
assert all(sha(out/k)==v for k,v in frozen['development'].items())
patch=out/'next-touch.patch'
diffs={name:run('git','diff','--no-index','--binary','--full-index','--','/dev/null',name,ok=(1,)) for name in files}
prior=b''.join(piece for name,piece in diffs.items() if '/next_touch/' not in name)
assert prior==(out.parent/'body.patch').read_bytes()
patch.write_bytes(b''.join(diffs.values()))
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
result=dict(base=base,sha256=sha(patch),size=patch.stat().st_size,paths=files,prior_bytes_match=True,baseline_paths=paths,all_files_matched=True,frozen_unchanged=True,apply='passed')
(out/'patch-check.json').write_text(json.dumps(result,indent=2)+'\n')
(out/'clean-location.txt').write_text(folder.name+'\n')
print(len(files),sha(patch),patch.stat().st_size,folder)
