"""Inside the shared limiter. No workers. Fail closed at the wall and CPU limits."""
from pathlib import Path
import subprocess, sys, time, resource, json, os
folder = Path(__file__).parent
ledger = folder / 'cpu.jsonl'
prev = sum(json.loads(line)['charge'] for line in ledger.read_text().splitlines()) if ledger.exists() else 0
remaining = min(30, 106-prev)
if remaining < 1: raise SystemExit('Reached CPU safety margin')
os.environ.update(UV_THREADPOOL_SIZE='1')
start = time.monotonic()
code = 124
try:
    code = subprocess.run(sys.argv[1:], timeout=remaining).returncode
except subprocess.TimeoutExpired:
    print('Timed out',file=sys.stderr)
used = resource.getrusage(resource.RUSAGE_CHILDREN)
cpu = used.ru_utime + used.ru_stime
entry = dict(utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()), wall=round(time.monotonic()-start,4),
    cpu=round(cpu,4),charge=round(cpu+.05,4),args=sys.argv[1:],exit=code)
with ledger.open('a') as f:f.write(json.dumps(entry)+'\n')
print('Charged %.3f s cumulatively, last job %.3f s CPU' % (prev+entry['charge'],cpu),file=sys.stderr)
sys.exit(code)
