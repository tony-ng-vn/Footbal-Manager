import sys, subprocess, resource, datetime, json, time
from pathlib import Path
file = Path(__file__).with_name('cpu.jsonl')
total = sum(json.loads(l)['cpu'] for l in file.read_text().splitlines()) if file.exists() else 0
if total>150: raise SystemExit('Stop. Reserve exhausted.')
start=time.monotonic()
stamp=datetime.datetime.now(datetime.timezone.utc).isoformat()
code=124
try:
    code=subprocess.run(sys.argv[1:],timeout=min(40,154-total)).returncode
finally:
    t=resource.getrusage(resource.RUSAGE_CHILDREN)
    cpu=round(t.ru_utime+t.ru_stime,5)
    with file.open('a') as f:
        print(json.dumps(dict(utc=stamp,cmd=sys.argv[1:],code=code,cpu=cpu,wall=round(time.monotonic()-start,4))),file=f)
    print('CPU %.3f / %.3f cumulative'%(cpu,cpu+total),file=sys.stderr)
sys.exit(code)
