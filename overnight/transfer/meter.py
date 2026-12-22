"""One serial job admitted by slot.py. Charge the larger of elapsed and child CPU."""
import json, os, resource, subprocess, sys, time
from pathlib import Path
log = Path(os.environ.get('TRANSFER_LEDGER',Path(__file__).with_name('cpu.jsonl')))
used = sum(json.loads(row)['charge'] for row in log.read_text().splitlines()) if log.exists() else 0
available = min(34, int(156-used))
if available < 1:
    raise SystemExit('No reserved time left')
def prepare():
    resource.setrlimit(resource.RLIMIT_CPU, (available, available+1))
start=time.monotonic()
try:
    code=subprocess.run(sys.argv[2:], timeout=available, preexec_fn=prepare).returncode
except subprocess.TimeoutExpired:
    code=124
stats=resource.getrusage(resource.RUSAGE_CHILDREN)
item=dict(job=sys.argv[1],utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),
          wall=round(time.monotonic()-start,4),cpu=round(stats.ru_utime+stats.ru_stime,4),status=code)
item['charge']=max(item['cpu'],item['wall'])
with log.open('a') as f:
    print(json.dumps(item),file=f)
print(item,'total',round(used+item['charge'],3),file=sys.stderr)
sys.exit(code)
