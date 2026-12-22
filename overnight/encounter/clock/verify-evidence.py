from pathlib import Path
import json,re,hashlib,csv,gzip,sys,os,subprocess
from datetime import datetime,timezone
C=Path(__file__).resolve().parent
def js(name):return json.loads((C/name).read_text())
def sha(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def tables(doc):
    data=[]
    prev=False
    for line in (C/doc).read_text().splitlines():
        if line.startswith('| '):
            if not prev:data.append([])
            if not line.startswith('| ---'):data[-1].append([s.strip() for s in line.strip('|').split('|')])
            prev=True
        else:prev=False
    return [rows[1:] for rows in data]
def nums(row):return [int(x) for x in row[1:]]
d=js('report/totals.json')
measures=tables('MEASUREMENTS.md')
assert len(measures)==5
assert [len(t) for t in measures]==[5,6,5,14,7]
alternatives=['fixed','retry','once5','retry5','jitter']
allarms=['chosen']+alternatives
def counts(block,label,metric):
    w=block['paired']['retry' if label=='chosen' else label][metric]
    return w['chosen' if label=='chosen' else 'control']
for row,arm in zip(measures[1],allarms):
    fields=['intent','complete','legacySolo','legacyFirst','legacyUseful','pressure','legacyLong','useful','clear']
    assert nums(row)==[counts(d['primary'],arm,f) for f in fields],row
for row,arm in zip(measures[2],alternatives):
    g=d['primary']['paired'][arm]['pressure']
    assert [int(x) for x in row[1:5]]==[g[k] for k in ('gains','losses','both','neither')]
    assert abs(float(row[5])-g['netPP'])<.00051 and float(row[6])==g['signP']
for row,name,field in zip(measures[3],['ordinary','wide']+['primary']*12,[
        'pressure','pressure','common_complete','complete_threat','complete_bothReach','common_intent',
        'common_activeThreat','complete_activeThreat','legacyLong','legacyFirst','legacyUseful',
        'legacySolo','projection','common_clean']):
    g=d[name]['paired']['retry'][field]
    assert nums(row)==[g[k] for k in ('n','chosen','control','gains','losses','both','neither')],row
for row,condition in zip(measures[4],['original','blind','late','otherPlant','shiftedA','faster','slower']):
    b=d['responsePairs'][condition]
    for n,f in enumerate(['launch','legacyUseful','legacySolo']):
        assert [int(x.strip()) for x in row[n+1].split('/')]==[counts(b,arm,f) for arm in allarms[:3:2]],row
    g=b['paired']['retry']['pressure']
    assert [int(x) for x in row[4:]]==[counts(b,a,'pressure') for a in allarms[:3]]+[g[k] for k in ('gains','losses','both','neither')],row
for row,arm in zip(measures[0],alternatives):
    if arm=='fixed':
        raw=js('round0b.json')
        expected=[13,9,len(raw['wins']),len(raw['losses']),raw['both'],raw['neither'],0]
    else:
        old=js('round'+str(1 if arm=='retry' else 2 if arm=='once5' else 3)+'.json')[arm]
        expected=[old['private'],old['alternative'],len(old['gains']),len(old['losses']),old['both'],old['neither'],old['legacyRecoveries']]
    assert nums(row)==expected
safety=tables('VALIDITY.md')
for row,arm in zip(safety[0],allarms):
    s=d['primary']['sides'][arm]
    expected=[s['statuses'].get(k,0) for k in ('launch','refused','decline','censored')]
    expected.extend([s[k] for k in ['gate','blocked','markerClean','markerMiss','clean','miss']])
    assert [int(x) if x!='-' else 0 for x in row[1:]]==expected,(row,expected)
mult=js('multiplicity.json')
for row,key in zip(safety[1],['surface gap','wrong foot or player','missed','phantom','post','limb envelope',
                              'simultaneous contacts','multiple','sameActorRepeated','differentActors','residual','residualNoDeepFlag','deep']):
    assert nums(row)==[mult[key][k] for k in ('occurrences','trajectories','starts')],row
print('All seven published tables match the saved data.')
for name,value in js('RESULT.json')['hashes'].items():assert sha(C/name)==value
for name,value in js('freeze.json')['source'].items():assert sha(name)==value,name
for name,value in js('freeze.json')['evidence'].items():assert sha(C/name)==value,name
for name,value in js('original.json').items():
    scope,rel=name.split('/',1)
    root={'encounter':C.parent,'frozen':Path('.'),'external':C.parent,'shoe':C.parent.parent/'shoe','extra':C.parent}[scope]
    assert sha(root/rel)==value,name
assert not subprocess.check_output(['git','diff','--cached','--name-only'])
assert subprocess.check_output(['git','diff','--name-only']).strip()==b'src/body/controller.ts'
links=0
for file in C.glob('*.md'):
    doc=file.read_text(encoding='ascii')
    for url in re.findall(r'\]\(([^)]+)\)',doc):
        if url=='SHA256SUMS':continue
        assert (C/url).exists(),(file,url)
        links+=1
print('Source, original, evidence and result digests intact.',links,'local Markdown links checked.')
log=[json.loads(line) for line in (C/'compute.jsonl').read_text().splitlines()]
assert (C/'compute.jsonl').read_bytes().startswith((C/'compute-through-proof.jsonl').read_bytes())
charge=sum(r['charge'] for r in log)
print('Ledger through previous job',len(log),round(charge,3),'charged',round(sum(r['cpu'] for r in log),3),'CPU')
assert charge<120 and max(r['cpu'] for r in log)<40
name=C/'SHA256SUMS'
excepted=['SHA256SUMS','compute.jsonl','evidence-check.txt']
files=sorted(p for p in C.rglob('*') if p.is_file() and str(p.relative_to(C)) not in excepted)
payload=''.join(f'{sha(p)}  {p.relative_to(C)}\n' for p in files)
if '--write' in sys.argv:
    name.write_text(payload)
assert name.read_text()==payload
for line in name.read_text().splitlines():
    digest,relative=line.split('  ',1)
    assert sha(C/relative)==digest,relative
print('Checksums',len(files),'files',sum(p.stat().st_size for p in files),'bytes list SHA256',sha(name))
print(datetime.now(timezone.utc).isoformat())
