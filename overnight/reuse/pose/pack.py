"""Build only this session's tool patch. Check against a temporary index and a disposable directory."""
import hashlib,os,sys,subprocess as sp,tempfile
from pathlib import Path
out=Path(__file__).resolve().parent
base="fa0d8af952a83b95c6d4e3617247448be6d6aa90"
def git(*args,**kw):
    return sp.check_output(["git",*args],**kw)
def sha(data):
    return hashlib.sha256(data).hexdigest()
assert git("rev-parse","HEAD").decode().strip()==base
assert git("diff","--name-only",base,"--","src","tests","package.json","public/motion/actions.bin")==b""
folder=Path("research/phase1/pose")
paths=sorted(folder.glob("*.mjs"))
assert paths and all(f.is_file() and not f.is_symlink() for f in paths)
assert sorted(folder.iterdir())==paths
assert len([f for f in paths if f.name.endswith(".test.mjs")])==1
patch=b""
for f in paths:
    data=f.read_bytes()
    assert data.isascii() and data.endswith(b"\n")
    assert all(line.rstrip()==line for line in data.splitlines()),f
    assert not any(x in data for x in [b'/Users/',b'/private/',b'/tmp/',b'Football-phase1.',b'/Downloads/'])
    diff=sp.run(["git","diff","--no-index","--full-index","--no-ext-diff","--no-color","--","/dev/null",str(f)],stdout=sp.PIPE)
    assert diff.returncode==1 and b"new file mode 100644" in diff.stdout
    patch+=diff.stdout
with tempfile.TemporaryDirectory(dir=out) as d:
    env=dict(os.environ,GIT_INDEX_FILE=d+"/index")
    git("read-tree",base,env=env)
    git("apply","--cached","--check","--whitespace=error-all","-",input=patch,env=env)
    git("apply","--reverse","--check","-",input=patch)
    git("apply","--whitespace=error-all","-",input=patch,cwd=d)
    for path in paths:assert (Path(d)/path).read_bytes()==path.read_bytes()
target=out/"pose.patch"
if target.exists():assert target.read_bytes()==patch,"Frozen patch changed"
else:target.write_bytes(patch)
digest="".join(sha(f.read_bytes())+"  "+str(f)+"\n" for f in paths)
if (out/"frozen.sha256").exists():assert (out/"frozen.sha256").read_text()==digest
else:(out/"frozen.sha256").write_text(digest)
print("Verified against",base,"in a temporary index, reverse check and isolated apply with byte comparison.")
print("Source count",len(paths),"patch bytes",len(patch),"SHA-256",sha(patch))
print(git("apply","--stat",str(target)).decode().strip())
