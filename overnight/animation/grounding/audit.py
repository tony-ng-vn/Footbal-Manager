"""Audit the saved reports and frozen patch, without starting another match."""
from pathlib import Path
import csv, hashlib, json, os, re, subprocess
G = Path(os.environ["G"])
def get(name):
    return json.loads((G / (name + ".json")).read_text())
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def file_rows(name):
    with (G / (name + ".csv")).open() as f:
        return list(csv.DictReader(f))
def check(path):
    for line in path.read_text().splitlines():
        value, name = line.split("  ", 1)
        assert sha(Path(name)) == value, name
check(G / "freeze.sha256")
assert get("coordination")["sha"] == (G / "coordination-final.txt").read_text().split()[0]
assert (G / "coordination-2.txt").read_text() == (G / "coordination-final.txt").read_text()
assert not Path((G / "watch-path.txt").read_text().strip()).exists()
assert (G / "animation.patch").stat().st_size == 66091
assert (G / "inherited.patch").read_bytes() == (G.parent / "animation.patch").read_bytes()
assert len(re.findall(r'^diff --git ', (G/'animation.patch').read_text(), re.M))==14
assert [r["round"] for r in get("feedback")] == [1,2,3,4]
assert all(all(r.get(k) for k in "hypothesis change command inputs outcome feedback decision next".split()) for r in get("feedback"))
assert get("summary")["repeat"]
assert get("summary")["clock"]["comparisons"]==1290
assert get("summary")["r3-screen"]["newOverlap"]==0
assert get("summary")["r3-screen"]["overlap"]==[59,59]
assert all(w["lost"]==w["gained"]==w["newSkids"]==0 for w in get("summary")["r3-screen"]["bands"])
assert all(w["lost"]==w["gained"]==w["newSkids"]==0 for w in get("summary")["r4-holdout"]["ground"])
assert all(w["reportsExceptExtraBytesEqual"] for w in get("equivalence"))
assert all(w["rows"] for w in get("watch")["cases"])
assert len(file_rows("impacts"))==68 and len(file_rows("timing"))==16
opens=get("r4-dev")+get("r4-holdout")
assert [sum(w["report"][k] for w in opens) for k in ("ticks","events","stanceChecks")] == [1764,182,38808]
assert all(w["report"]["digests"][0]==w["report"]["digests"][1] for w in opens)
assert "pass 35" in (G/"tests.log").read_text() and "'exit': 0" in (G/"types.log").read_text()
assert (G/"HANDOFF.md").read_text().isascii() and (G/"feedback.json").read_text().isascii()
text=(G/"HANDOFF.md").read_text()
for path in re.findall(r'\]\(([^)]+)\)',text):
    if path.startswith('https://') or path=='SHA256SUMS': continue
    assert (G/path).is_file(), path
assert sha(G/"animation.patch") in text
assert all(w["report"]["first15"] in text for w in get("r4-dev"))
for code in re.findall(r'```bash\n(.*?)```',text,re.S):
    subprocess.run(["bash","-n"],input=code,text=True,check=True)
for script in G.glob("*.sh"):
    subprocess.run(["bash","-n",str(script)],check=True)
for p in G.glob("*.json"):
    json.loads(p.read_text())
logs=[json.loads(line) for line in (G/"cpu.jsonl").read_text().splitlines()]
assert sum(row["cpu"] for row in logs)<96 and max(row["wall"] for row in logs)<39
print("Evidence and commands verified. Four rounds, 14 patch files, six starts, 1764 frames, 182 events, 38808 predicates, 68 exact development impacts, 16 timing rows.")
print("Checksums exclude the accumulating CPU ledger, live audit output and the checksum list itself.")
files = sorted(p for p in G.iterdir() if p.is_file() and not p.name.startswith(".") and p.name not in {"cpu.jsonl","audit.log","SHA256SUMS"})
(G/"SHA256SUMS").write_text("".join(sha(p)+"  "+p.name+"\n" for p in files))
print("Checksummed",len(files),"files.")
