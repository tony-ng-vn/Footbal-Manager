"""Reduce only this job's generated trials to their digests and small logs."""
from pathlib import Path
from hashlib import sha256
import json
root=Path(__file__).resolve().parent
assert root.name=='manager' and root.parent.name=='Football-phase1'
history=root/'history'
history.mkdir(exist_ok=True)
assert len(json.loads((root/'feedback.json').read_text()))>=26
def file(k):
    p=root/k
    assert p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(root)
    return p
def checksum(p):
    return sha256(p.read_bytes()).hexdigest()
doomed=[]
trials={}
for v in ['trial','trial-2','small-screens','trial-4','trial-5','candidate']:
    folder=root/v
    assert folder.is_dir() and not folder.is_symlink()
    assert {p.name for p in folder.iterdir()} <= {'One instruction.html','evidence.json','self-check.json'}
    e=json.loads(file(v+'/evidence.json').read_text())
    assert e['html']==checksum(file(v+'/One instruction.html'))
    trials[v]={}
    for p in sorted(folder.iterdir()):
        assert file(v+'/'+p.name)==p
        if v=='candidate': assert checksum(p)==checksum(file(p.name))
        trials[v][p.name]={'sha256':checksum(p),'bytes':p.stat().st_size}
        doomed.append(p)
for v in ['working.tmp','trial-self.json']+['maps'+str(w)+'.png' for w in [176,177,305,328,329,545,546]]:
    p=file(v)
    if p.suffix=='.png': assert p.read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
    trials[v]={'sha256':checksum(p),'bytes':p.stat().st_size}
    doomed.append(p)
out=history/'trial-hashes.json'
assert not out.exists()
out.write_text(json.dumps(trials,indent=2)+'\n')
print('Removing',len(doomed),'generated intermediate files amounting to',sum(p.stat().st_size for p in doomed),'bytes.')
for p in doomed: p.unlink()
for v in ['trial','trial-2','small-screens','trial-4','trial-5','candidate']:
    (root/v).rmdir()
logs=['alternate','alternative-check','assembly','assembly-2','audit','clock-consistency','close-impact','compact-map','copy','corroboration','counts','edge-2','edge-3','edge-compact','edge-job','edge-wide','edge','frozen','geometry','impact-2','impact-3','impact','initial','joint-tests','labels-2','labels','late','map-proof','narrow','pack-height','pack-probe','panels','pilot','probe','small-screens','trial-2','trial-4','trial-5','trial-export','trial-self','widths']
move=[name+'.log' for name in logs]+['alternate.json','pilot.json','append.py','pin.sh','package.sh','package-format.sh','verify.sh','freeze.sh','rebuild.sh','confirm.sh','validate-counts.sh','shortlist.mjs','initial.mjs','probe.mjs','pack-check.mjs','geometry.mjs','impact.mjs','widths.mjs','close-impact.mjs','map-proof.mjs']
for v in move:
    target=history/v
    assert not target.exists()
    file(v).rename(target)
assert len(list(root.rglob('*.html')))==1
print('Archived',len(move),'historical records and helper scripts. The final portable HTML remains unchanged.')
