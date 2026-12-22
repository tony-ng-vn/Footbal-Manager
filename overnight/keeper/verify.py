"""Verify packaged evidence and all handoff links, without starting the match."""
from pathlib import Path
from hashlib import sha256
import csv
import json
import re
import sys

root = Path(__file__).resolve().parent
phase = root.parent
work = Path.cwd()
source = work / "research/phase1/keeper"
def digest(raw):
    return sha256(raw).hexdigest()
def sha(path):
    return digest(path.read_bytes())
def read(name):
    return json.loads((root / name).read_text())
def manifest(name):
    return [line.split("  ", 1) for line in (root / name).read_text().splitlines()]

text = (root / "HANDOFF.md").read_text("ascii")
urls = re.findall(r'\]\(([^)]+)\)', text)
assert len(urls) >= 30
for url in urls:
    url = url.strip("<>")
    p, _, line = url.partition(":")
    target = Path(p)
    if target == root / "SHA256SUMS" and "--seal" in sys.argv:
        continue
    assert target.is_absolute() and target.exists(), target
    if line:
        assert 0 < int(line) <= len(target.read_text().splitlines())
print("Local handoff links", len(urls))
for name in ["keeper.patch","keeper-only.patch","Second touch.html"]:
    assert sha(root / name) in text
joint = (phase / "Joint.patch").read_bytes()
assert digest(joint) in text
assert (root / "keeper.patch").read_bytes() == joint + (root / "keeper-only.patch").read_bytes()
assert len(manifest("source.sha256")) == 29
for h, path in manifest("source.sha256"):
    assert sha(work / path) == h, path
for file in ["frozen.sha256","checked.sha256"]:
    for h, path in manifest(file):
        # The two earlier lists are historical snapshots, not the final source list.
        file_path = (work if "/" in path else root) / path
        if path.endswith("trace.mjs"):
            file_path = root / "trace-initial.txt"
        if path.endswith("validate.mjs") and file=="frozen.sha256":
            file_path = root / "validate-initial.txt"
        raw = file_path.read_bytes()
        if path=="correction.md":
            first = raw.split(b"The free-path loop")[0].rstrip()
            assert h in (digest(first+b"\n"), digest(first+b"\n\n"), digest(first)), path
        else:
            assert digest(raw)==h, (path,h,digest(raw))
print("Current and historical source digests verified")
prefix, trace, film = read("prefix.json"), read("incident.json"), read("film.json")
assert prefix["eventSHA"] in text and prefix["pathSHA"] in text
assert prefix["seconds"] == 3157 and prefix["count"] == 63141
assert [prefix[key]["count"] for key in ("events","changes","paths")] == [5846,24,3087]
for key, snapshot in prefix["snapshots"].items():
    assert sha(root / (key+".v8")) == snapshot["sha256"]
assert film["file"] == sha(root / "Second touch.html") == read("playback-check.json")["file"] == read("layouts.json")["html"]
assert all(not x["consoleMessages"] for x in read("layouts.json")["views"])
assert [x["id"] for x in film["proof"]] == ["live","steady","blind","brake"]
assert [x["liveDigest"] for x in film["proof"]] == [trace["digest"],read("turn.json")["results"][0]["digest"],
    read("pressure.json")["results"][1]["digest"],read("opponent.json")["results"][1]["digest"]]
assert [x["goal"]["team"] for x in film["proof"]]==[1]*4
assert len([x for x in trace["hits"] if x["impulses"][0]["id"]=="home-1"]) == 23
assert [trace["hits"][-2]["time"],trace["hits"][-1]["time"],trace["exit"]["time"]] == [3155.987380532454,3156.0009590748045,3156.484448448459]
assert sha(root/"contacts.csv")==read("velocity.json")["sha256"]
with (root/"contacts.csv").open() as fh:
    contacts=list(csv.DictReader(fh))
assert len(contacts)==26 and [float(r["time_s"]) for r in contacts]==[h["time"] for h in trace["hits"]]
assert all(row["no_more_boots_ending"]=="goal" for row in contacts[2:])
assert (root / "repro.log").read_text().count("Identical bytes in") == 15
for name in ("engine.tap","tests-repeated.tap"):
    log = (root/name).read_text()
    assert "# pass 59\n# fail 0" in log
feedback=read("feedback.json")
assert [r["round"] for r in feedback] == list(range(1,13))
assert all(all(r.get(k) for k in ("hypothesis","change","source","inputs","measured","feedback","decision","next")) for r in feedback)
jobs=[json.loads(line) for line in (root/"cpu.jsonl").read_text().splitlines()]
assert max(j["wall"] for j in jobs)<32 and sum(j["charge"] for j in jobs)<100
assert round(sum(j["charge"] for j in jobs[:1+next(i for i,j in enumerate(jobs) if j["job"]=="coordination-read")]),4)==64.379
print("All evidence, controls, source records and budgets checked")
files=sorted(p for p in root.iterdir() if p.is_file() and p.name not in ("SHA256SUMS","cpu.jsonl"))
assert not any(p.name.startswith("check-") and p.suffix==".html" for p in files)
lines="".join(sha(p)+"  "+p.name+"\n" for p in files)
if "--seal" in sys.argv:
    (root/"SHA256SUMS").write_text(lines)
assert (root/"SHA256SUMS").read_text()==lines
print("Sealed files", len(files), "bytes",sum(p.stat().st_size for p in files))
print("SHA256SUMS",sha(root/"SHA256SUMS"))
