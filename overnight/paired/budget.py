"""Run inside slot.py, serially. Log admitted CPU seconds, excluding queue time."""
import json, os, resource, subprocess, sys, time
from pathlib import Path
log = Path(__file__).with_name('cpu.jsonl')
used = sum(json.loads(s)['cpu'] for s in log.read_text().splitlines()) if log.exists() else 0
cap = min(10, int(54 - used))
if cap < 1:
    raise SystemExit('No budget left')
def limit():
    resource.setrlimit(resource.RLIMIT_CPU, (cap, cap + 1))
started = time.perf_counter()
status = subprocess.call(sys.argv[1:], preexec_fn=limit)
r = resource.getrusage(resource.RUSAGE_CHILDREN)
own = resource.getrusage(resource.RUSAGE_SELF)
cpu = round(r.ru_utime + r.ru_stime + own.ru_utime + own.ru_stime, 4)
record = dict(task=os.environ.get('PAIRED_TASK', 'check'), code=status, cpu=cpu,
              elapsed=round(time.perf_counter() - started, 4), total=round(cpu + used, 4))
with log.open('a') as f:
    print(json.dumps(record), file=f)
print(record, file=sys.stderr)
sys.exit(status)
