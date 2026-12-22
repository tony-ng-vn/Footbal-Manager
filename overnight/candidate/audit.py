# Verify portable receipt copies, without simulating or accessing other worktrees.
from pathlib import Path
import json,hashlib,sys
here=Path(__file__).resolve().parent
def load(path):
    return json.loads((here/path).read_text())
def sha(file):return hashlib.sha256(file.read_bytes()).hexdigest()
summary=load('episodes.json')
digest=sha(here/'episodes.json')
assert digest=='2d17de2b5ed3da59a79eedde71561e3707b2ab5ade85de50dfc18efbbe8d0688'
cases=summary['cases']
assert len(cases)==4
totals={}
for label,suffix in [('original','stock01'),('joint','joint01')]:
    name='match-prefix-'+suffix+'.json'
    if '--save' in sys.argv:
        original=here.parent/'receipts'/name
        assert not (here/name).exists()
        receipt=json.loads(original.read_text())
        assert receipt['script']==sha(here.parent/'receipts/match-prefix.mjs')
        assert digest==receipt['data']['input']
        (here/name).write_bytes(original.read_bytes())
    receipt=load(name)
    data=receipt['data']
    assert data['label']==label and data['input']==digest
    assert len(data['proof'])==4
    for row,proof in zip(cases,data['proof']):
        part=row[label]
        for key in ('eventHash','coachHash','pathHash','streamHash','frameHash'):
            assert part[key]==proof[key],key
        assert part['unobservedStreamHash']==part['streamHash']
        for key in ('seed','seconds','variation'):
            assert row['input'][key]==proof[key]
        assert len(part['events'])==proof['events'] and part['samples']==proof['n']
        assert proof['long']==(label=='joint' and proof['variation']!='swap plans')
    totals[label]={k:sum(x[k] for x in data['proof']) for k in ['n','events','paths','long']}
    totals[label]['longEvents']=sum(x['events'] for x in data['proof'] if x['long'])
    totals[label]['longPaths']=sum(x['paths'] for x in data['proof'] if x['long'])
    totals[label]['file']=name
    totals[label]['sha256']=sha(here/name)
lens=load('lens2.json')
totals['camera']={k:sum(r[k] for r in lens) for k in ['total','lost','clippedBodies','clippedTag']}
totals['camera']['views']=len(lens)
totals['camera']['minProjectedPx']=min(r['minHeight'] for r in lens)
p=load('parity-export.json')['cases']
totals['inline']={k:sum(r[k] for r in p) for k in ['seen','stale','announcements','missing','cues','poses','hits','aroundContacts']}
assert totals['inline']['cues']==sum(totals['inline'][k] for k in ['seen','stale','announcements','missing'])
g=load('geometry-matched.json')
changes=g['unequalLengthDifferences'][0]['differences']
totals['endpoint']={'players':sorted(set(x['player'] for x in changes)),'joints':len(changes),
    'maxDelta':max(changes,key=lambda x:x['displacementM']),'same400':g['matched400'],'same401':g['matched401']}
totals['firstChanges']=[]
for c in cases:
    d=c['differences']
    result={'seed':c['input']['seed'],'tick':d['firstFrame'],'event':d['firstEvent']['index'],'identity':d['firstIdentity']['index']}
    for key in ['original','joint']:
        event=d['firstIdentity'][key]
        result[key]=[event['time'],event.get('player'),event['kind'],event.get('action')]
    totals['firstChanges'].append(result)
print(json.dumps(totals,indent=2))
