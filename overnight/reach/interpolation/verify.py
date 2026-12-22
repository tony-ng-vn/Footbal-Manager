from pathlib import Path
import hashlib, json, re
out = Path(__file__).parent
def read(name):
    return json.loads((out/(name+'.json')).read_text())
def checksum(path):
    return hashlib.sha256((out/path).read_bytes()).hexdigest()
tests = {}
for log in ['focused-2','guards-final','transfer','recording']:
    s = (out/(log+'.log')).read_text()
    n = int(re.search(r'tests (\d+)',s)[1])
    assert 'fail 0' in s and 'skipped 0' in s and 'pass '+str(n) in s
    tests[log] = n
assert sum(tests.values()) == 104
assert checksum('final.json') == checksum('from-patch-final.json') == checksum('final-repeat.json')
assert [row['round'] for row in read('feedback')] == list(range(len(read('feedback'))))
prefix = {}
for name in ['develop','validate','final']:
    before, after = (read(v+'-'+name) for v in ('base','candidate'))
    for a,b in zip(before,after,strict=True):
        assert [a[k] for k in ('seed','homeDirection','opening','press','initialHash')] == [b[k] for k in ('seed','homeDirection','opening','press','initialHash')]
        assert a['strikes']==a['matched'] and b['strikes']==b['matched']
    def summarize(frames):
        passes = sum([s['passes'] for s in frames],[])
        def how(p):
            n = p['nextContact']
            if not n: return 'unresolved'
            if n['kind'] not in ['touch','strike']: return 'whistle'
            if n['player']==p['player']: return 'self'
            return 'teammate' if n['player'].split('-')[0] == p['player'].split('-')[0] else 'opponent'
        return dict(frames=sum(s['frames'] for s in frames),events=sum(s['events'] for s in frames),strikes=sum(s['strikes'] for s in frames),
            requests=sum(s['activePassChoices'] for s in frames),choicesWithoutStrike=sum(s['choicesWithoutPassStrike'] for s in frames),
            passes=len(passes),short=sum(p['achieved'] < p['requested'] for p in passes),
            next={k:sum(how(p)==k for p in passes) for k in ['teammate','self','opponent','whistle','unresolved']},
            cpuMs=sum(s['cpuMs'] for s in frames),wallMs=sum(s['wallMs'] for s in frames))
    prefix[name] = dict(base=summarize(before),candidate=summarize(after))
warm=[read('warm-'+g) for g in ['validate','final']]
base=sum(g['baseCpuMs'] for g in warm)
proposed=sum(g['candidateCpuMs'] for g in warm)
assert all(len(g['rows'])==16 for g in warm)
for g in ['validate','final']:
    data=read(g)
    for row in [data['candidate']['impact'],data['candidate']['sweep'],data['extra']['allIncludingExtras']]:
        assert row['falsePositive']==0 and row['hits']/row['reachable']>=.9
        assert row['hits']+row['falseNegative']+row['missesTimed']==row['reachable']
cpu = sum(float(line.split()[1]) for line in (out/'cpu.tsv').read_text().splitlines() if line.startswith(('user ', 'sys ')))
print(json.dumps(dict(tests=tests, total=sum(tests.values()), finalHash=checksum('final.json'), patchHash=checksum('reach.patch'),prefix=prefix,
       warmBase=base,warmProposed=proposed,warmPercent=(proposed/base-1)*100,extraMsPerTick=(proposed-base)/(32*300), priorCpuSeconds=cpu),indent=2))
