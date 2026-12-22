"""Independent audit of the input cohorts. Only physical starts enter the application."""
import collections, gzip, hashlib, json, os
from pathlib import Path
root=Path(os.environ['P'])
h=root/'shoe'
dest=Path(os.environ['S'])/'evidence'
sha=lambda data:hashlib.sha256(data).hexdigest()
f=json.loads((h/'freeze.json').read_text())
for name,digest in f['files'].items():
    data=Path(name).read_bytes()
    if name=='research/phase1/encounter/starts.mjs':
        assert data.count(b'export function draw(')==1
        data=data.replace(b'export function draw(',b'function draw(')
    assert sha(data)==digest,name
report={'frozen':len(f['files']),'groups':{},'later':[]}
for cohort in ['validation','broad','fresh','transfer','reserve']:
    path='final/'+cohort+'.json.gz'
    data=(h/path).read_bytes()
    assert sha(data)+'  '+path in (h/'SHA256SUMS').read_text().splitlines()
    rows=json.loads(gzip.decompress(data))
    assert len(set(x['name'] for x in rows))==len(rows)
    status=collections.Counter(r['first']['kind'] for r in rows)
    reasons=collections.Counter(r['first'].get('reason') for r in rows if r['first']['kind'] not in ('clear','hit'))
    report['groups'][cohort]={'n':len(rows),'sha256':sha(data),'status':status,'reasons':reasons}
    if cohort in ('fresh','transfer'):
        for row in rows:
            if row['first']['kind']=='other' and row['trial']['kind']=='hit':
                first=row['first']['step']
                trial=row['trial']['step']
                assert first<trial
                report['later'].append(dict(name=row['name'],cohort=cohort,body=row['first']['name'],
                    step=first,boot=row['trial']['name'],wouldBeStep=trial))
            if row['name'] in ['9881544-Left-active','9881512-Right-active']:
                print(row['name'],row['start'],row['first']['kind'],row['first'].get('reason'),row['verification'])
counts=lambda groups,kind:sum(report['groups'][g]['status'][kind] for g in groups)
assert [counts(['validation','broad'],x) for x in ['hit','clear']]==[218,38]
assert [counts(['fresh','transfer'],x) for x in ['hit','clear','other']]==[160,102,28]
assert len(report['later'])==15
print(json.dumps(report['groups']))
with (dest/'cohorts.json').open('x') as out:json.dump(report,out,indent=2)
