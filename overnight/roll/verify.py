"""Check saved local receipts independently without rerunning a match."""
from collections import Counter
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

out = Path(__file__).resolve().parent
data = lambda name: json.loads((out / name).read_bytes())
lines = lambda name: (out / name).read_bytes().splitlines()
checksum = lambda path: sha256(path.read_bytes()).hexdigest()
seed = lambda k: 9896000 + (137*k % 1000)
base = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
git = lambda *args: subprocess.check_output(['git', *args])
assert git('rev-parse', 'HEAD').decode().strip() == base
assert not git('diff', '--cached', '--name-only', base)
assert git('show',base+':src/small-match/perception/sight.ts') == (out/'stock-sight.ts').read_bytes()
assert git('diff','--binary','--full-index',base) == (out/'roll.patch').read_bytes()
assert (out/'full.patch').read_bytes() == (out/'roll.patch').read_bytes() + (out/'research.patch').read_bytes()
for name in ['patches.sha256','frozen.sha256','challenge.sha256']:
    for entry in lines(name):
        if b'  ' not in entry or not re.match(rb'^[0-9a-f]{64}  ',entry):
            continue
        digest, path = entry.decode().split('  ',1)
        assert checksum((out if name == 'patches.sha256' else Path())/path) == digest, path
assert checksum(out/'../line/decision.patch') == 'ac517a55298f2e349cb491c49bf0329b46951c9bda506cb8288c413906913c87'
assert checksum(out/'roll.patch') == '9111c6728f7b9914eb265322edfbe5959cfab133f6cbd3353b18df71fca4a2f7'
print('Original snapshot, unchanged index, isolated patch, frozen sources and patch hashes passed.')
assert [r['round'] for r in data('feedback.json')] == list(range(1,10))
for row in data('feedback.json'):
    assert all(row[k] for k in ('hypothesis','change','command','inputs','outcome','feedback','decision','next'))
for link in re.findall(r'\]\(([^)]+)\)',(out/'HANDOFF.md').read_text('ascii')):
    assert (out/link).exists(), link
assert 'pass 57' in (out/'focused.txt').read_text() and 'fail 0' in (out/'focused.txt').read_text()
assert 'fail 1' in (out/'red-final.txt').read_text()
jobs = [json.loads(a) for a in lines('jobs.jsonl')]
assert any(j['status']==0 and any(x.endswith('/bin/tsc') for x in j['arg']) for j in jobs)
boundary = data('boundaries.json')['result']
assert boundary['queries']==42140 and not sum(boundary[k] for k in ('moved','lateMoving','changedBefore'))
races = data('races-final.json')
assert races['races']['changed']==219 and len(races['contacts'])==18
assert len([t for t in races['trials'] if t['lead']=='mirror' and t['old']==t['fixed']])==4
print('Nine rounds, links, tests, boundaries, symmetric ties and physical sweep receipts passed.')
old,new = [data(n+'.json') for n in ['stock','fixed']]
assert old['witness']==new['witness'] and len(old['rows'])==len(new['rows'])==5
for a,b in zip(old['rows'],new['rows']):
    assert a['ball']==b['ball'] and a['at']['x']==b['at']['x'] and a['at']['y']==b['at']['y']
    assert not b['at']['vx'] and not b['at']['vy'] and b['times']==a['continuous']
    assert (a['times']!=b['times'])==(a['epsilon']==0)
z = {d['mode']:d for d in data('replay-zero.json')['rows']}
assert len({d['privateHash'] for d in z.values()})==1
assert z['mate']['changed']==1 and z['self']['changed']==1
for key, matches in [('stock',['self','noop','sensor']),('all',['mate','both','repeat'])]:
    assert all(z[k]['stream']==z[key]['stream'] for k in matches)
p = json.loads(lines('pilot-confirm.jsonl')[0])
assert p['streams']==[z['stock']['stream'],z['all']['stream']] and p['split']==107 and p['counts']['lost_press']==1
assert p['streams'][0]!=p['streams'][1] and p['next'][0]==p['next'][1]
nudges = data('replay-nudges.json')['rows']
assert len(nudges)==13
for i in range(1,13,3):
    a,b,c = nudges[i:i+3]
    assert a['stream']==b['stream'] and a['privateHash']==b['privateHash']==c['privateHash']
    assert a['reason']==z['all']['reason'] and c['reason']==z['stock']['reason']
print('Five development variants, restored ties, matched private input and paired historical controls passed.')
allrows = {}
summary = data('summary.json')
for mode,n,times,flips in [('base',72,15423,3),('flip',8,2177,0),('swap',8,1674,0),('role',8,1823,1)]:
    raw = [line for i in range(0,n,18) for line in lines(f'fresh/{mode}-{i}.jsonl')]
    group = summary[mode]
    assert len(raw)==n==group['runs']==group['planned']
    assert sha256(b''.join(raw)).hexdigest()==group['digest']
    total = Counter()
    for k,line in enumerate(raw):
        r = json.loads(line)
        assert (r['mode'],r['seed'],r['seconds'])==(mode,seed(k),12)
        assert r['streams'][0]==r['streams'][1] and r['contacts'][0]==r['contacts'][1]
        assert not r['evidence'] and 'split' not in r and r['counts']['ticks']==241
        assert len(r['input'])==64
        total.update(r['counts'])
        total['identicalReplay']+=1
        allrows[mode,seed(k)] = r
    assert dict(total)==group['totals'] and total['pursuitTimes']==times and total['rankFlips']==flips
    for key,g in group['groups'].items():
        pairs = [r['grouped'][key] for (m,s),r in allrows.items() if m==mode and key in r['grouped']]
        assert [len(pairs),sum(x for x,y in pairs),sum(y for x,y in pairs)]==[g['openings'],g['intervals'],g['observerIntervals']]
    print(mode,n,'original/corrected pairs with identical streams, verified counts, groupings and digest.')
assert (out/'repeat.jsonl').read_bytes()==lines('fresh/base-0.jsonl')[0]+b'\n'
cases = data('comparisons.json')
assert sum(len(case['changes']) for case in cases)==4
for case in cases:
    assert case['streams']==allrows[case['mode'],case['seed']]['streams']
    for change in case['changes']:
        assert change['fixed']['to'].endswith('-6') and change['fixed']['intent']==change['original']['intent']
print('Byte repeat and all four short-study changed comparisons passed.')
long = [json.loads(line) for i in [72,76] for line in lines(f'long-{i}.jsonl')]
assert [r['seed'] for r in long]==list(map(seed,range(72,80)))
totals,intervals = Counter(),Counter()
for r in long:
    assert r['mode']=='base' and r['seconds']==36
    assert (r['streams'][0]==r['streams'][1]) == ('split' not in r)
    totals.update(r['counts'])
    intervals.update({k:x[0] for k,x in r['grouped'].items()})
    allrows['base',r['seed']]=r
one = data('one.json')
assert dict(totals)==one['counts'] and dict(intervals)==one['intervals']
[r] = [row for row in long if 'split' in row]
[e] = r['evidence']
assert r['seed']==one['seed']==9896823 and (r['split'],r['firstBody'],r['firstBall'])==(513,514,545)
assert e['input']==e['other']=='2f29c3260a0140e5936fecd9143a105e35cee160c4ef1fb389b5c1e1a5959272'
assert e['gap']==5.0478566009588155 and e['before']==['home-7','home-8'] and e['after']==['home-8']
assert r['order']['index']==r['playerOrder']['index']==5 and r['next'][0]==r['next'][1]
assert r['later']==dict(gained_press=65,lost_press=25,gained_hold=5,lost_hold=4,gained_receive=24,lost_receive=30)
a,b,c = one['checks']
assert a['stream']==b['stream']==r['streams'][0] and c['stream']==r['streams'][1]
assert a['next'][:2]==c['next'][:2] and a['next'][2][1]!=c['next'][2][1]
assert a['fellow']==b['fellow']==c['fellow'] and b['replaced']==c['replaced']
assert a['full']['intent']==e['original']['intent'] and c['full']['intent']==e['fixed']['intent']
print('Eight distinct longer pairs, the isolated teammate intervention, two negative controls and contact ordering passed.')
for group,size in [('clean',4),('long',1)]:
    for idx,v in enumerate(['stock','fixed']):
        arm = data(f'{group}-{v}.json')
        assert len(arm['results'])==size
        assert arm['source']==checksum((out/'stock-sight.ts') if idx==0 else Path('src/small-match/perception/sight.ts'))
        for row in arm['results']:
            rec = allrows[row['mode'],row['seed']]
            assert row['plain']==row['repeat']==rec['streams'][idx]
            assert row['decisions']==22*(1+row['seconds']*20)
print('20 independent stream comparisons passed for the four short controls and changed longer case.')
print('Conservative charge before this final receipt check',round(sum(max(j['wall'],j['cpu'])+.1 for j in jobs),3),'s.')
print('Verified at', datetime.now(timezone.utc).isoformat())
