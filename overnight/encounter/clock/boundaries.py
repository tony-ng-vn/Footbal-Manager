"""Summarize contact failures with explicit multiplicity and identify any nominal tie."""
from pathlib import Path
from collections import Counter
import json,gzip
C=Path(__file__).resolve().parent
data=[]
for file in sorted((C/'fresh').glob('*.jsonl.gz')):
    for line in gzip.open(file):
        r=json.loads(line)
        for name,case in r['cases'].items():
            cases=[('rival','aloneB',case['rival'])]
            cases.extend((arm,form,branch[form]) for arm,branch in case['arms'].items() for form in ['pair','solo'])
            for arm,form,q in cases:
                m=q['marker']
                fault=m['chord'] or {}
                deep=m['deep']
                sub=m['sub'] or {}
                v=q['cut'] or {}
                tags=[]
                residual=fault.get('reason')=='missed residual entry' or sub.get('cause')=='missed residual entry'
                if residual:tags.append('residual')
                if residual and not deep:tags.append('residualNoDeepFlag')
                if deep:tags.append('deep')
                if len(m['events'])>1:tags.append('multiple')
                if len(m['seq'])>len(set(m['seq'])):tags.append('sameActorRepeated')
                if len(set(m['seq']))>1:tags.append('differentActors')
                if m['stop']:
                    tags.append(m['stop']['reason'])
                    if m['stop']['time']>v['time']:tags.append('stoppedAfterEarlierCut')
                if q['cut']:tags.append('censored')
                if q['clean']:tags.append('clean')
                if q['clean'] and not m['events']:tags.append('cleanNoHit')
                if q['clean'] and m['events']:tags.append('cleanHit')
                if q['shoe']['state'] not in ('clear','within 2 mm'):tags.append(q['shoe']['state'])
                if q['tail']:tags.append('post')
                if len(m['events']) and q['eventsBefore']:tags.append('anyEarlier')
                if m['stop'] and m['stop']['reason']=='simultaneous contacts':
                    print(r['key'],r['side'],name,arm,form,m['stop'],q['cut'])
                data.append((r['key'],r['side'],q['hash'],tags))
out={}
for name in sorted(set(t for *_,tags in data for t in tags)):
    ds=[(k,s,h) for k,s,h,tags in data if name in tags]
    out[name]=dict(occurrences=len(ds),trajectories=len({h for k,s,h in ds}),starts=len({k for k,s,h in ds}))
    print(name,*out[name].values())
(C/'multiplicity.json').write_text(json.dumps(out,indent=2)+'\n')
