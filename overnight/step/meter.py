"""One admitted payload. Leave a margin for accounting and queue exit."""
import json, os, resource, subprocess, sys, time
from pathlib import Path
root = Path(os.environ['S'])
logs = [root/'cpu.jsonl', root/'repeat-cpu.jsonl']
used = sum(json.loads(line)['charge'] for log in logs if log.exists() for line in log.read_text().splitlines())
limit = min(13, int(72 - used - .2))
if limit < 1:
    raise SystemExit("Budget exhausted")
def restrict():
    resource.setrlimit(resource.RLIMIT_CPU, (limit, limit))
t = time.monotonic()
status = 125
try:
    status = subprocess.run(sys.argv[2:], timeout=limit, preexec_fn=restrict).returncode
except subprocess.TimeoutExpired:
    status = 124
finally:
    cpu = resource.getrusage(resource.RUSAGE_CHILDREN)
    row = dict(job=sys.argv[1], utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),
               limit=limit, elapsed=round(time.monotonic()-t,6),cpu=round(cpu.ru_utime+cpu.ru_stime,6),exit=status)
    row['charge'] = round(max(row['elapsed'],row['cpu'])+.20,6)
    log = logs[int((root/'SHA256SUMS').exists() or (root/'sealed-ledger').exists())]
    with log.open('a') as f:
        print(json.dumps(row), file=f)
    print(row, 'total',round(used+row['charge'],6), file=sys.stderr)
sys.exit(status)
