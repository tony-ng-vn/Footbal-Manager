"""Read back the delivered study, links, movements and adverse cases."""
from pathlib import Path
from hashlib import sha256
from collections import Counter
import csv, gzip, json, re, sys, platform, subprocess
out=Path(__file__).resolve().parent
lab=Path('research/phase1/gather')
def read(name):
    f=out/name
    return json.loads(gzip.decompress(f.read_bytes()) if f.suffix=='.gz' else f.read_bytes())
def digest(f):
    return sha256(f.read_bytes()).hexdigest()
def csvrows(name):
    with (out/name).open() as f:return list(csv.DictReader(f))

lock=read('locked.json')
for k,v in lock['frozen']['files'].items():assert digest(Path(k))==v
for k,v in lock['frozen']['protocol'].items():assert digest(out/k)==v
patch=read('patch-check.json')
assert patch['forward'] and patch['matchesWorktree'] and patch['cleanReverse']
assert digest(out/'gather.patch')==patch['sha256']
assert [str(f) for f in sorted(lab.iterdir())]==patch['paths']
assert all(not f.is_symlink() and f.read_bytes().isascii() for f in lab.iterdir())
for path in [*lab.glob('*.py'),*out.glob('*.py')]:compile(path.read_text(),path.name,'exec')
for path in out.glob('*.json*'):
    if path.suffix=='.jsonl':continue
    read(path.name)
for doc in out.glob('*.md'):
    assert doc.read_bytes().isascii()
    for url in re.findall(r'\]\(([^)]+)\)',doc.read_text()):
        if not url.startswith('https://'):assert (out/url).is_file(),(doc.name,url)
feedback=read('feedback.json')
assert [f['round'] for f in feedback]==list(range(8))
assert all(all(k in row and row[k] for k in ['change','hypothesis','decision','next','outcome','command','feedback','inputs']) for row in feedback)
assert read('select-via-audit.json')['order']<read('select-cost-audit.json')['order']
ledger=[json.loads(line) for line in (out/'cpu.jsonl').read_text().splitlines()]
assert max(q['wall'] for q in ledger)<38 and sum(q['charge'] for q in ledger)<175
assert abs(sum(q['charge'] for q in ledger)-ledger[-1]['total'])<1e-6
caseFiles=sorted(out.glob('case-*.json.gz'))
cases={}
for f in caseFiles:
    z=read(f.name)
    p=z['entry']
    assert z['verify']['reload'] and z['verify']['replacedHiddenVelocities'] and z['verify']['resume']==p['state']
    assert z['stock']['decision']['view']==z['option']['decision']['view']
    assert z['early'][0]['time']==p['time'] and z['early'][0]['player']==p['actor']
    for key in ('stock','option'):
        assert all(len(row)==len(z['fields']) for row in z[key]['commands'])
    cases[z['key']]=z
pairs=csvrows('decisions.csv')
assert len(pairs)==328 and len({r['case'] for r in pairs})==2
assert sum(int(r['firstDifference']) for r in pairs)==4
assert len(read('stock-agreement.json'))==4
assert '# pass 56' in (out/'final-check.tap').read_text() and '# fail 0' in (out/'final-check.tap').read_text()
assert 'Job exit 0' in (out/'final-types.log').read_text()
assert len(read('sight-r4.json')['records'])==5 and len(read('sight-selection.json')['records'])==3
history=read('history.json')
for tag in ('original','original-line','original-via','original-cost'):
    assert read(tag+'.json.gz')['digest']==history['inputs']['83167']['eventStream']
for tag in ('original-via','original-cost'):
    assert all(row[0]['entry']['stock']==row[0]['entry']['option'] for row in read(tag+'.json.gz')['pairs'])
assert all(x['stock']['strike']['sameChoice']==x['option']['strike']['sameChoice'] for x in read('exit-stock.json')['cases'])
results={}
for mode in ('base','flip','swap'):
    name='held-'+mode
    main=read(name+'-audit.json')
    steps=csvrows(name+'-changes.csv')
    ids=[r['key'] for r in steps]
    failures=sorted(r['key'] for r in steps if {'danger','danger7'}.intersection(r['added'].split()))
    assert ids==main['changedIDs'] and failures==main['newDangerIDs']
    assert len(ids)==main['changed'] and len(ids)+main['declines']==main['matched']
    assert main['matched']==main['eligibleStock']==main['eligibleOption']==main['eligiblePassive']
    assert main['allReleases']==main['commanded']==sum(main['sources'].values())
    data=[]
    for part in main['files']:
        calls=[q for q in ledger if q['cmd'][-1]==part and 'freeze.py' in q['cmd'][-2]]
        assert len(calls)==1 and calls[0]['code']==0 and calls[0]['utc']>lock['utc']
        data.extend(read(part+'.json.gz'))
    assert [r['start']['seed'] for r in data]==list(range(9892500,9892520))
    rows={p['key']:p for r in data for p in r['pairs']['via']}
    assert len(rows)==main['matched']
    for key in rows.keys()&cases.keys():assert rows[key]==cases[key]['entry']
    example=next((dict(start=r['start'],release=x) for r in data for x in r['feeds'] if x['reason']=='opponent'
        and not x['eligible'] and x['optionReason']==x['reason'] and 8<=x['length']<=16 and 6<=x['mean']<=14),None)
    assert example is not None
    aq=main['metrics']
    assert not aq['useful']['gain'] and not aq['escape']['gain']
    assert all(aq[key][arm]==0 for key in ['edgeBreak','missing'] for arm in ['stock','option'])
    assert not aq['immediate']['gain'] and not aq['immediate']['loss']
    assert all(aq[k]['stock']+len(aq[k]['gain'])==aq[k]['option']+len(aq[k]['loss']) for k in aq)
    results[mode]=dict(verifiedStarts=len(data),allReleases=main['allReleases'],matched=len(rows),
        changed=len(ids),danger=failures,negative=example)
print(json.dumps(dict(checkedBase=patch['base'],checkedFiles=len(patch['paths']),sha256=patch['sha256'],
    locked=digest(out/'locked.json'),python=platform.python_version(),feedback=len(feedback),caseFiles=len(cases),
    decisionRows=len(pairs),results=results,
    throughPreviousJob=dict(jobs=len(ledger),rawCPU=round(sum(x['cpu'] for x in ledger),3),charged=ledger[-1]['total'],
    largestCPU=max(x['cpu'] for x in ledger),largestWall=max(x['wall'] for x in ledger),
    codes=Counter(x['code'] for x in ledger))),indent=1))
