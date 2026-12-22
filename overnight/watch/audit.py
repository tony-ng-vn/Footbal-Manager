"""Cross-check independent handoffs and the preserved artifacts without running the game."""
from pathlib import Path
from hashlib import sha256
import json, re, base64, subprocess
w=Path(__file__).resolve().parent
root=w.parent
def read(p): return json.loads(p.read_text())
def digest(p): return sha256(p.read_bytes()).hexdigest()
def git(*args): return subprocess.check_output(['git',*args],text=True).strip()
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('rev-parse','HEAD')==base
assert not git('diff','--name-only',base,'--','.',':!.entire')
orig=root/'integration'/'portable'/'integration.patch'
assert digest(orig)=='20e69997fc50662bfe4107b62d772082adeae7b41fe414fa8c177c5e1a981f85'
patch=w/'watch.patch'
def changes(patch):
    blocks=patch.read_text().split('diff --git ')[1:]
    return {b.split(' b/',1)[1].splitlines()[0]:sha256(b.encode()).hexdigest() for b in blocks}
old=changes(orig)
new=changes(patch)
assert len(old)==11 and len(new)==17 and old.keys()<=new.keys()
assert all(f=='player.html' or f.startswith(('research/phase1/integration/','research/phase1/watch/')) for f in new)
files=set(git('ls-files','--others','--exclude-standard','--','.',':!.entire').splitlines())-{'node_modules'}
assert files==set(new),files^set(new)
assert patch.read_text().isascii()
html=w/'Player Lab.html'
page=html.read_text()
assert not any(s in page for s in ['/Users/','/private/tmp/','/motion/actions.bin','node_modules/.vite'])
assert page.count('<script')==1 and page.count('<style>')==1
assert '<span id="build-label">Baseline fa0d8af</span>' in page
embed=re.findall(r'data:application/octet-stream;base64,([A-Za-z0-9/+=]+)',page)
assert len(embed)==1 and base64.b64decode(embed[0])==Path('public/motion/actions.bin').read_bytes()
old_replay=read(root/'integration'/'round8.json')
browser=read(w/'browser6.json')
assert browser['protocol']=='file:' and browser['offline'] and browser['errors']==[] and browser['smoke']=='passed'
assert browser['saved']==dict(ticks=400,different=0,first=-1)
assert browser['guard']['seconds']<60 and browser['guard']['cpu']<40
assert 'Metal' in browser['gpu']['renderer'] and 'Metal' in browser['scene']['backend']
assert old_replay['scene']=={key:browser['scene'][key] for key in ['players','balls']}
assert str(old_replay['seed'])==browser['seed']=='2201'
for playback in [old_replay['playback'],browser['playback']]:
    assert [r['rate'] for r in playback]==[1,.25]
    assert all(abs(r['simulated']-r['rate']*r['ms']/1000)<.001 for r in playback)
first=browser['landmarks'][0]
assert first==browser['landmarks'][3] and old_replay['tick']==first['tick']
p=old_replay['desktop']
assert first['pose']==[p['x'],p['y'],*p['rotation']]
assert old_replay['lost']['control'].split(' / ')[-1] in browser['control']
orig_events=root/'integration'/'portable'/'verification.json'
assert (w/'events.json').read_bytes()==orig_events.read_bytes()
rows=read(w/'parity.json')['cases']
initial=read(w/'original-projection.json')
refs=read(root/'receipts'/'sequence-reference.json')
for a,b in zip(initial,rows):
    assert (a['opening'],a['events'])==(b['opening'],b['eventHash'])
for r in rows[:3]:
    seed=int(r['query'].split('=')[1])
    assert r['first15']==next(ref['shortHash'] for ref in refs if ref['seed']==seed)
assert rows[-1]['query']=='seed=2201&reverse=1' and rows[-1]['opening']!=rows[0]['opening']
assert rows[2]['losses']==0 and rows[0]['losses']==1
movie=w/'Player Lab - Baseline.mp4'
video=browser['movie']
assert video['maxBallErrorM'] < 1e-5 and not video['allowSoftware']
assert 'h264_videotoolbox' in video['probe']['tags']['encoder']
assert video['frames']==sum(i['frames'] for i in video['plan'])==245
assert read(w/'movie-check.json')['decoded']==video['frames']
assert 'pass 9' in (w/'tests.log').read_text() and 'fail 0' in (w/'tests.log').read_text()
cpu=[json.loads(r) for r in (w/'cpu.jsonl').read_text().splitlines()]
for name in ['tests7','types7','browser6','movie-decode','export7']:
    assert [r for r in cpu if r['name']==name][-1]['status']==0
print(json.dumps(dict(base=base,original=digest(orig),changed=[f for f in old if old[f]!=new[f]],unchanged=[f for f in old if old[f]==new[f]],added=[f for f in new if f not in old],trackedChanges=0,oldAndNewTouchAndSpinEqual=True,oldAndNewRatesAndControlAgree=True,originalOpenings=2,independentHashes=3,poses=sum(r['poses'] for r in rows),contacts=sum(r['contacts'] for r in rows),checksums={f.name:digest(f) for f in [patch,html,movie]}),indent=2))
