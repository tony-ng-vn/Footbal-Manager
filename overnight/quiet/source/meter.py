"""Run one named admitted check and account for child and driver CPU."""
import os, sys, time, subprocess as sp, resource, json
from pathlib import Path
start = time.monotonic()
here = Path(__file__).resolve().parent
out = Path(os.environ.get('QUIET_OUT', here.parent)).resolve()
out.mkdir(exist_ok=True)
os.environ['QUIET_OUT'] = str(out)
log = out / 'usage.jsonl'
args = sys.argv[1:]
assert args and args[0] in ('audit', 'replay', 'check', 'bundle')
prior = [json.loads(line) for line in log.read_text().splitlines()] if log.exists() else []
used = sum(x['cpu'] for x in prior)
isgame = args[0]=='replay' and '--dry' not in args
if isgame:
    assert not any(x['args']==args and x.get('match') for x in prior), 'one attempt per game'
    assert sum(x.get('match',False) for x in prior)<3
limit = min(64.5 if isgame else 12, 168-used)
assert limit >= (42 if isgame else 1), 'insufficient headroom'
os.environ['QUIET_STOP'] = str(start+limit)
# All work is serial. The game child has its own shorter subprocess timeout.
status = 124
try:
    status = sp.run([sys.executable,'-B',str(here/(args[0]+'.py')),*args[1:]],timeout=limit).returncode
finally:
    cpu = sum(r.ru_stime+r.ru_utime for r in [resource.getrusage(w) for w in (resource.RUSAGE_SELF, resource.RUSAGE_CHILDREN)])
    row = dict(args=args,match=isgame,rc=status,cpu=round(cpu,6),wall=round(time.monotonic()-start,4),
               total=round(used+cpu,5),utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()))
    with log.open('a') as f: f.write(json.dumps(row)+'\n')
    print(row,flush=True)
sys.exit(status)
