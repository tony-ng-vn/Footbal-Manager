"""One approved serialization-only recovery. The registered probe and match stay byte-identical."""
import os, sys, time, resource, difflib
from pathlib import Path
start=time.monotonic()
here=Path(__file__).resolve().parent
os.environ.setdefault('QUIET_OUT',str(here.parent))
sys.path.insert(0,str(here.parent/'source'))
from seal import *
log=OUT/'usage.jsonl'
assert __debug__ and sys.argv[1:] in (['roundtrip'],['repeat'])
game=sys.argv[1]=='repeat'
prior=[json.loads(x) for x in log.read_text().splitlines()]
used=sum(x['cpu'] for x in prior)
cap=min(64.5 if game else 10,168-used)
assert cap>=(42 if game else 2)
assert not any(x['args']==['recovery','repeat'] and x['match'] for x in prior)
assert not (OUT/'repeat-trace.json').exists() and not (OUT/'repeat-choices.csv.gz').exists()
assert not list(OUT.rglob('trace.json')) and not list(OUT.rglob('choices.csv.gz'))
assert not list(OUT.glob('.snapshot-*'))
assert sum(x['match'] for x in prior)<=3
assert all(x['rc']!=0 for x in prior if x['args']==['replay','repeat'])
os.environ['QUIET_STOP']=str(start+cap)
status=1
try:
    preflight()
    g=load('repeat')
    original=(HERE/'replay.py').read_text()
    line='monitor.close({data,extra,starts,events,changes,paths})'
    assert original.count(line)==1
    revised=original.replace(line,'monitor.close({data,extra,starts:JSON.parse(JSON.stringify(starts)),events,changes,paths})')
    diff=''.join(difflib.unified_diff(original.splitlines(True),revised.splitlines(True),
        fromfile='a/source/replay.py',tofile='b/source/replay.py'))
    if not game:
        with snapshot() as w:
            (w/'roundtrip.mjs').write_bytes((here/'roundtrip.mjs').read_bytes())
            response=sp.check_output(['node','--single-threaded','roundtrip.mjs'],cwd=w,
                env={**os.environ,'QUIET_INPUT':str(g['d'])},timeout=4,text=True)
        check=json.loads(response)
        assert check['epsilonRejected']>0 and check['rawStrictRejected'] and check['serializedExact']
        with (OUT/'serialization.diff').open('x') as f:f.write(diff)
        save('roundtrip.json',dict(check=check,revised=sha(revised.encode()),source=digest(here/'roundtrip.mjs'),
                                   frozen=digest(OUT/'frozen.json')))
        print(check)
    else:
        proof=read(OUT/'roundtrip.json')
        assert proof['frozen']==digest(OUT/'frozen.json') and proof['source']==digest(here/'roundtrip.mjs')
        assert proof['revised']==sha(revised.encode()) and (OUT/'serialization.diff').read_text()==diff
        assert proof['check']['epsilonRejected']>0 and proof['check']['rawStrictRejected'] and proof['check']['serializedExact']
        with tempfile.TemporaryDirectory(dir=OUT,prefix='.diagnostic-') as tmp:
            p=Path(tmp)/'replay.py'
            p.write_text(revised)
            env={**os.environ,'PYTHONPATH':str(HERE)}
            sp.run([sys.executable,'-B',str(p),'repeat'],env=env,check=True,timeout=cap-(time.monotonic()-start))
    status=0
finally:
    cpu=sum(u.ru_utime+u.ru_stime for u in (resource.getrusage(resource.RUSAGE_SELF),resource.getrusage(resource.RUSAGE_CHILDREN)))
    receipt=dict(args=['recovery',sys.argv[1]],match=game,rc=status,cpu=round(cpu,6),wall=round(time.monotonic()-start,4),
                 total=round(used+cpu,5),utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()))
    with log.open('a') as f:f.write(json.dumps(receipt)+'\n')
    print(receipt)
