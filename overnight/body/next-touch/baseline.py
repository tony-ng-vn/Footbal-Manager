"""Recount the old receipt and replay the old fall before development."""
import json, sys, hashlib
from pathlib import Path
from dataclasses import asdict, replace
from time import process_time
sys.path.insert(0, 'research/phase1/body')
from receiving import run, cases
dest=Path(__file__).parent
old=dest.parent
def read(file):
    return json.loads(file.read_text())
results=[]
for group in ("validation","final"):
    rows=read(old/(group+".json"))["rows"]
    for key,ok in (("fall",lambda r:r["fall_ms"] is not None),("ready",lambda r:r["ready_ms"] is not None),("ready upright",lambda r:r["ready_ms"] is not None and r["fall_ms"] is None)):
        pairs=[(ok(r['recovery']),ok(r['early_brace'])) for r in rows]
        results.append(dict(panel=group,outcome=key,starts=len(rows),added=pairs.count((False,True)),lost=pairs.count((True,False))))
assert results==read(old.parent/"receipts/body-check.json")
records={}
for case in cases('validation'):
    if case.seed!=9851102:continue
    oldrow=next(r for r in read(old/'validation.json')['rows'] if r['case']['seed']==case.seed and r['case']['sign']==case.sign)
    for change,c in [('same',case),('opposite',replace(case,lateral=-case.lateral,back=-case.back))]:
        arms={}
        for arm in ('recovery','early_brace'):
            frames=[]
            measured=run(c,arm,frames)
            if change=='same':assert measured==oldrow[arm]
            if arm=='recovery' and change=='same':
                assert measured['ready_ms']==488 and measured['fall_ms']==1612
                assert not (measured['ready_ms'] is not None and measured['fall_ms'] is None)
            hit=measured['impact']
            key=(hit['sample']+measured['ready_ms']//2 if measured['ready_ms'] is not None else None)
            wanted=[f for f in frames if f['sample']==key or f['sample']==c.onset or 0<=f['sample']-c.onset-(measured['fall_ms'] or 0)//2<25]
            arms[arm]=dict(outcome=measured,initial_or_event_frames=wanted)
            print(c.sign,change,arm,measured['first'],measured['ready_ms'],measured['fall_ms'],measured['recovery_ms'],measured['slip_mm'])
        records[str(case.sign)+'-'+change]=dict(case=asdict(c),**arms)
for s in ('1','-1'):
    for arm in ('recovery','early_brace'):
        assert records[s+'-same'][arm]['outcome']['prefix']==records[s+'-opposite'][arm]['outcome']['prefix']
(dest/'baseline.json').write_text(json.dumps(dict(recount=results,records=records),indent=2)+'\n')
