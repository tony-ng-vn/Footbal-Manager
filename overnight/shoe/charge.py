import datetime, json, os, resource, subprocess, sys, time
from pathlib import Path
log = Path(__file__).with_name('compute.jsonl')
cost = sum(json.loads(line)['charge'] for line in log.read_text().splitlines()) if log.exists() else 0
timeout = min(36, 151-cost)
if timeout < 0.1: raise SystemExit('Budget reserved for launcher overhead.')
t=time.monotonic()
ts=datetime.datetime.now(datetime.timezone.utc).isoformat()
try:
    code=subprocess.run(sys.argv[1:],timeout=timeout).returncode
except subprocess.TimeoutExpired:
    code=124
u=resource.getrusage(resource.RUSAGE_CHILDREN)
wall=time.monotonic()-t
cpu=u.ru_utime+u.ru_stime
charge=round(max(wall,cpu)+.055,6)
with log.open('a') as out:
    print(json.dumps(dict(utc=ts,cmd=sys.argv[1:],cpu=round(cpu,6),wall=round(wall,6),charge=charge,exit=code)),file=out)
print(f'CPU {cpu:.3f}, elapsed {wall:.3f}, total charge {cost+charge:.3f}, exit {code}',file=sys.stderr)
sys.exit(code)
