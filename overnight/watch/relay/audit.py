"""Final consistency checks, after the guarded run has closed."""
from pathlib import Path
import hashlib, json, gzip, re, os

r = Path(__file__).resolve().parent
w = r.parent
base = w.parent
def data(n):
    return json.loads((r / n).read_text())
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

checks = data('inputs.json')
for file, target in checks['redirect'].items():
    assert sha(base / 'redirect' / file) == target
for file, target in checks['project'].items():
    assert sha(Path(file)) == target
assert sha(w / 'watch.patch') == checks['watch']
assert sha(r / 'replay.json.gz') == checks['replay']
assert (r / 'relay.patch').read_bytes() == (w / 'watch.patch').read_bytes() + (r / 'relay-after-watch.patch').read_bytes()
entries = [l for l in (r / 'relay.patch').read_text().splitlines() if l.startswith('diff --git ')]
assert len(entries) == 34
assert all(l.startswith('diff --git a/research/phase1/relay/') for l in entries[17:])
record = json.loads(gzip.decompress((r / 'replay.json.gz').read_bytes()))
clock = data('decoded-map.json')
browser = data('browser1.json')
decode = data('decoded1.json')
assert browser['ok'] and not browser['errors'] and browser['existingCaptures'] == browser['remainingCaptures'] == []
assert browser['html'] == clock['sha256'] == sha(r / 'First time.html')
assert browser['movieSha256'] == sha(r / 'First time.mp4')
assert browser['scene']['online'] is False and browser['scene']['protocol'] == 'file:'
assert browser['outside'] == browser['tagOverlap'] == 0
assert browser['maxBallM'] < 1e-8 and browser['maxBodyM'] < 1e-8
assert 'Metal' in browser['scene']['gpu'] and 'h264_videotoolbox' in browser['probe']['tags']['encoder']
assert browser['movieFrames'] == decode['decoded'] == decode['presentationTimesChecked'] == clock['frames'] == 452
assert decode['hardwareDecode'] and decode['wrongCells'] == decode['adjacentPitchRepeats'] == 0
assert sum(c['frames'] * len(c['cueTicks']) for c in clock['clips']) == decode['cueCells']
assert clock['recording'] == checks['replay']
cursor = 0
for c in clock['clips']:
    assert c['first'] == cursor and c['last'] == cursor + c['frames'] - 1
    for step in c['milestones']:
        when = step['firstAtOrAfter']
        assert c['first'] <= when <= c['last']
        ideal = (c['start'] + (when - c['first']) * c['speed']) / clock['fps']
        assert ideal == step['sampledTime']
        assert ideal - c['speed'] / clock['fps'] < step['actual'] <= ideal
    cursor += c['frames']
for c in (0, 3):
    left, right = clock['clips'][c:c+2]
    for k in ('seed','start','end','frames','speed','firstSeconds','lastSeconds'):assert left[k] == right[k]
assert cursor == clock['frames']
proofs = []
for number in (128,197,240,439):
    file = r / ('sample-%03d.jpg' % number)
    assert file.read_bytes()[:2] == b'\xff\xd8'
    clip = next(c for c in clock['clips'] if c['first'] <= number <= c['last'])
    proofs.append(dict(file=file.name, sample=number, filmTime=number/20,
        matchTime=(clip['start']+(number-clip['first'])*clip['speed'])/20, sha256=sha(file)))
assert len(list(r.glob('*.jpg'))) == decode['reviewSamples'] == len(proofs)
assert not list(r.glob('*.part.mp4')) and not list(r.glob('recording-*'))
rows = data('surfaces.json')['rows']
assert all(row['maxBallM'] < 1e-10 and row['maxMatrixError'] < 1e-8 for row in rows)
assert rows[-1]['noContact']['peak'] == 0 and rows[-1]['noContact']['later'] > rows[-1]['noContact']['carry']
assert record['summary'] == data('tally.json')['sum']
measurements = data('lens3.json')
assert all(row['misses'] == row['bodyMisses'] == row['otherMisses'] == 0 for row in measurements)
history = data('feedback.json')
assert len(history) >= 4
for i, h in enumerate(history, 1):
    assert h['round'] == i
    assert all(h.get(k) for k in ('hypothesis','change','command','inputs','measured','feedback','decision','next'))
tasks = [json.loads(s) for s in (r / 'cpu.jsonl').read_text().splitlines()]
assert max(t['wall'] for t in tasks) < 40 and sum(t['cpu'] for t in tasks) < 155
assert [t['name'] for t in tasks if t['status']] == ['writer']
assert len([t for t in tasks if t['name'].startswith('browser')]) == 1
if (r/'HANDOFF.md').exists():
    doc = (r/'HANDOFF.md').read_text(encoding='ascii')
    for path in re.findall(r'\]\(([^)]+)\)', doc):
        assert (r/path.strip('<>')).exists(), path
    for label in ['First time.html','First time.mp4','relay.patch','relay-after-watch.patch']:
        assert sha(r/label) in doc
print(json.dumps(dict(stills=proofs, rounds=len(history), recordedSamples=cursor, headlessSamples=sum(x['samples'] for x in measurements),
    poseSamples=sum(row['poses'] for row in rows), rigSamples=sum(row['rigSamples'] for row in rows),
    matrices=sum(row['rigSamples']*row['jointsPerSample'] for row in rows), openedContacts=sum(row['contacts'] for row in rows),
    inlineSamples=sum(row['poses'] for row in clock['rows']), unchangedWatch=True, fullFiles=len(entries), addedFiles=len(entries)-17), indent=2))
