"""Remove only the known scratch builds and captures after hashing them."""
from pathlib import Path
import hashlib,json
out=Path(__file__).resolve().parent
checks=out/"checks"
def get(name):
    return json.loads((checks/(name+".json")).read_bytes())
def verify(path,expect):
    assert path.is_file() and not path.is_symlink()
    assert hashlib.sha256(path.read_bytes()).hexdigest()==expect,path.name
files={}
for index in range(3):
    files["clip%d.gz"%index]=get("source%d"%index)["payload"]
for key in ["module","revised","proof"]:
    files[key+".tmp"]=get(key+"-build")["htmlSha256"]
verify(out/"See the decision.html",files["proof.tmp"])
assert get("delivery")["sha256"]==files["proof.tmp"]
assert get("recipe")["equal"]["clip0.gz"]==files["clip0.gz"]
for name,expected in files.items():
    verify(out/name,expected)
empty=["trial-build.json","capture0.log","capture1.log","capture2.log","proof-build.log",
       "transport-revised.log","transport-pressure.log","revised-build.log","module-build.log",
       "proof-primary.log","proof-control.log","proof-away.log","types-initial.log",
       "all-players.log","detail.log","integrity.log","paired.log"]
for name in empty:
    assert not (checks/name).is_symlink() and (checks/name).read_bytes()==b""
print(json.dumps({"removedBuilds":files,"bytes":sum((out/name).stat().st_size for name in files),
                  "emptyTemporaryOutputs":empty},indent=2))
for name in files:
    (out/name).unlink()
for name in empty:
    (checks/name).unlink()
