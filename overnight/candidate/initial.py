import hashlib, json, subprocess as s, os, sys
from pathlib import Path
out=Path(__file__).resolve().parent
root=out.parent
base="fa0d8af952a83b95c6d4e3617247448be6d6aa90"
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def git(*a):return s.check_output(["git",*a],text=True).strip()
manifest=root/"receipts/full-joint.json"
assert sha(manifest)=="598770378ebaa22fd39c215e9191facd3ae9bc2c350139e7dcc72687f99f6c18",sha(manifest)
info=json.loads(manifest.read_text())
assert git("rev-parse","HEAD")==info["base"]==base
assert not git("diff","--name-only",base)
assert not git("diff","--cached","--name-only")
log=out/"inputs.json"
assert not log.exists()
items=[dict(path="watch/watch.patch",sha256="652e701f2a6922cc0457d1ac800e6b11d3c6c68b14c58df4de38a34cb802d4b2"),*info["changes"]]
assert len(items)==4
paths=[]
for item in items:
    path=root/item["path"]
    assert path.is_file() and not path.is_symlink() and root in path.resolve().parents
    assert sha(path)==item["sha256"]
    changed=[r.split("\t")[-1] for r in git("apply","--numstat",str(path)).splitlines()]
    assert not set(changed).intersection(paths)
    paths.extend(changed)
    git("apply","--check","--whitespace=error-all",str(path))
    print("checked",item["path"],item["sha256"],len(changed),flush=True)
# All four pass individually and touch disjoint files. Apply each once in manifest order.
for item in items:
    path=root/item["path"]
    assert sha(path)==item["sha256"]
    git("apply","--whitespace=error-all",str(path))
    print("applied",item["path"],flush=True)
for item in items:
    git("apply","--reverse","--check","--whitespace=error-all",str(root/item["path"]))
files={k:sha(Path(k)) for k in paths}
log.write_text(json.dumps(dict(base=base,manifest=sha(manifest),patches=items,files=files),indent=2)+"\n")
print(len(files),"files verified. Orig watch HTML",sha(root/"watch/Player Lab.html"))
