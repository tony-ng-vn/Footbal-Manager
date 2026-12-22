"""Charge serial jobs only after entering the common low-priority slot."""
import json, math, os, resource, signal, subprocess, sys, time
from pathlib import Path
ledger = Path(os.environ["HEADING_DIR"], "cpu.jsonl")
if (ledger.parent / "SHA256SUMS").exists():
    # A later authorized replay must not append to the sealed overnight log.
    ledger = ledger.with_name("review-cpu.jsonl")
past = sum(json.loads(row)["cpu"] for row in ledger.read_text().splitlines()) if ledger.exists() else 0
limit = min(11, math.floor(44 - past))
if limit < 1:
    raise SystemExit("CPU allowance exhausted")
def cap():
    resource.setrlimit(resource.RLIMIT_CPU, (limit,limit))
    signal.alarm(limit)
started = time.monotonic()
when = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
print("admitted", when, "cap", limit, flush=True)
p = subprocess.run(sys.argv[2:], preexec_fn=cap)
total = 0
for who in (resource.RUSAGE_SELF, resource.RUSAGE_CHILDREN):
    usage = resource.getrusage(who)
    total += usage.ru_utime + usage.ru_stime
row = dict(job=sys.argv[1], utc=when, cpu=round(total,6), elapsed=round(time.monotonic()-started,6), status=p.returncode)
with ledger.open("a") as f:
    print(json.dumps(row),file=f)
print(row, "charged", round(past+total,6), flush=True)
sys.exit(p.returncode)
