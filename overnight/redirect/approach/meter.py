"""Run once inside the shared slot. Do not admit more work than the local cap."""
import json, os, resource, sys, subprocess, time
from pathlib import Path
log = Path(__file__).with_name("cpu.jsonl")
records = [json.loads(l) for l in log.read_text().splitlines()] if log.exists() else []
used = sum(r["charge"] for r in records)
cap = min(35, int(172 - used))
if cap < 1:
    raise SystemExit("Metered allowance exhausted")
start = time.monotonic()
def bounded():
    resource.setrlimit(resource.RLIMIT_CPU, (cap, cap + 1))
code = subprocess.call(sys.argv[2:], preexec_fn=bounded, env={**os.environ, "UV_THREADPOOL_SIZE": "1"})
wall = time.monotonic() - start
cpu = resource.getrusage(resource.RUSAGE_CHILDREN)
own = resource.getrusage(resource.RUSAGE_SELF)
seconds = cpu.ru_utime + cpu.ru_stime + own.ru_utime + own.ru_stime
charge = round(max(seconds, wall), 4)
record = dict(label=sys.argv[1], utc=time.strftime("%FT%TZ", time.gmtime()), status=code,
              cpu=round(seconds, 4), elapsed=round(wall, 4), charge=charge, total=round(used + charge, 4))
with log.open("a") as f:
    f.write(json.dumps(record)+"\n")
print(record, file=sys.stderr)
raise SystemExit(code)
