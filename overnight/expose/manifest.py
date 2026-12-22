"""Seal all evidence in this folder, then verify it without changing it."""
import hashlib,json,re,resource,sys,time
from pathlib import Path

out=Path(__file__).resolve().parent
target=out/'manifest.sha256'
sealing=sys.argv[1:]==['--seal']
assert sealing or sys.argv[1:]==['--check']
resource.setrlimit(resource.RLIMIT_CPU,(1,1))
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def contents():
    assert not any(p.is_dir() or p.is_symlink() for p in out.iterdir())
    return ''.join(sha(p)+'  '+p.name+'\n' for p in sorted(out.iterdir()) if p!=target)
def read(p):return json.loads((out/p).read_bytes())
def facts():
    ledger=[json.loads(s) for s in (out/'cpu.jsonl').read_text().splitlines()]
    cost=sum(max(r['cpu'],r['wall'])+.075 for r in ledger)
    assert abs(cost-ledger[-1]['chargedTotal'])<1e-5
    assert cost+1 < 85 and max(max(r['cpu'],r['wall']) for r in ledger) < 25
    assert {r['label'] for r in ledger if r['status']!=0} == {'scorer-red','sighted','rolling'}
    records = {r['label']:r for r in ledger}
    freeze = read('frozen.json')
    assert sha(out/'frozen.json')=='0b6e0fec5ab08c2a53ac0d2eda6a35939c06258df017c62ca60b3d3a0eea071b'
    assert sha(out/'PANEL.md')==freeze['signature']['protocol']
    assert records['focused-tests']['status']==0
    for b in freeze['signature']['blocks']:
        digest=sha(out/(b+'.json.gz'))
        for action in ['run','verify']:
            job=action+'-'+b
            assert records[job]['status']==0 and records[job]['utc']>freeze['utc'][:19]
            assert action+' '+b+' '+digest in (out/(job+'.log')).read_text()
    assert [r['round'] for r in read('feedback.json')]==list(range(1,16))
    for r in read('feedback.json'):
        for k in ['hypothesis','change','command','inputs','outcome','feedback','decision','next']:
            assert r[k]
    proof=read('audit.json')
    assert proof['primary']['pairs']['n']==14 and proof['primary']['pairs']['seeds']==4
    assert proof['primary']['pairs']['action']==dict(old=2,fixed=2,gain=0,loss=0)
    assert proof['primary']['pairs']['received']==dict(old=6,fixed=6,gain=0,loss=0)
    assert proof['primary']['pairs']['control']==dict(old=4,fixed=6,gain=2,loss=0)
    assert proof['primary']['pairs']['bumpAfterCut']==dict(old=2,fixed=6,gain=4,loss=0)
    assert proof['primary']['pairs']['actionsByWindow']['2']==dict(old=4,fixed=6,gain=2,loss=0,censored=0)
    assert proof['planComparison']['motion']==72 and proof['planComparison']['commands']==72
    assert proof['primary']['before']['statuses']==dict(exposed=28,masked=122,unchanged=302)
    assert proof['late']['after']['ticks']==146 and proof['late']['cuts']==0
    assert proof['ordinary']['trials']==0 and proof['ordinary']['before']['ticks']==81
    assert proof['checks']['response windows']==294 and proof['checks']['constructed impulse clocks']==1176
    assert records['detail-repeat']['status']==records['tables-and-recheck']['status']==0
    follow=read('follow.json')['pairs']
    assert len(follow)==14
    for arm,n in [('old',2),('fixed',6)]:
        cases=[r[arm] for r in follow if r[arm]['first'][0]=='home-9']
        assert len(cases)==6 and all(s['firstNewAction'] for s in cases)
        assert sum(s['firstOtherOrStop'][0].startswith('home-') for s in cases)==n
    detail=read('detail.json')
    assert len(detail)==5
    witness=next(r for r in detail if r['label']=='ordinary-216')
    for a in ['old','fixed']:
        v=witness[a]
        sight=next(s for s in v['snapshots'] if s['tick']==v['first']['decisionTick'])
        assert sight['nearestAge'] is None and sight['nearest']=='home-10'
        assert round(sight['separation'],4)==.9002 and v['firstBump']['step']==1515
        assert v['control']['time']==12.925 and v['following']['player']=='away-6'
    assert sha(out/'full.patch')=='6f9e3723729d26e334c1dcd9d309832f9148c2e78e65ec71b23581dc24cae0e1'
    assert sha(out/'after-input.patch')=='6dc4f24fd06e2ea98a3396bec343ecd557825a7cdcbb834b7804e97eebe9a23f'
    for path in out.glob('*.md'):
        assert path.read_text().isascii() and path.stat().st_size>0, path
        for link in re.findall(r'\]\(([^)]+)\)',path.read_text()):
            if link.startswith('https://') or link=='manifest.sha256': continue
            assert (out/link.split('#')[0]).exists(), (path,link)
    for doc in ['HANDOFF.md','REPLAY.md','DETAIL.md','PROTOCOL.md','PANEL.md','SOURCES.md','FINDINGS.md']:
        assert (out/doc).exists()
    print(len(ledger),'metered jobs. Conservative charge',round(cost,6),'seconds. Largest batch',
          max(max(r['cpu'],r['wall']) for r in ledger),'seconds.')
facts()
if sealing:
    with target.open('x',encoding='ascii') as f: f.write(contents())
assert contents()==target.read_text(encoding='ascii'), 'Changed file or manifest'
print('SHA-256 on',len(target.read_text().splitlines()),'files passed. Manifest',sha(target))
print('Manifest check used',round(time.process_time(),6),'CPU seconds with a 1 second cap.')
