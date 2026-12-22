"""Charge more than measured CPU, including elapsed time with the slot held."""
import json, os, resource, subprocess, sys, time
from pathlib import Path
folder = Path(os.environ["G"])
ledgers = [folder/"cpu.jsonl",folder/"repeat-cpu.jsonl"]
# Choose the activity log after command completion so the seal itself is counted separately.
used = sum(json.loads(s)["charge"] for f in ledgers if f.exists() for s in f.read_text().splitlines())
limit = min(19, int(63 - used - .20))
if limit < 1:
    raise SystemExit("Local budget exhausted. No admission.")
def cap():
    resource.setrlimit(resource.RLIMIT_CPU, (limit, limit + 1))
start = time.monotonic()
try:
    status = subprocess.run(sys.argv[2:], timeout=limit, preexec_fn=cap).returncode
except subprocess.TimeoutExpired:
    status = 124
usage = resource.getrusage(resource.RUSAGE_CHILDREN)
entry = dict(job=sys.argv[1], utc=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
             seconds=round(time.monotonic()-start, 5),
             cpu=round(usage.ru_utime+usage.ru_stime, 5), exit=status)
entry["charge"] = round(max(entry["seconds"], entry["cpu"]) + .20, 5)
ledger = ledgers[int((folder/"SHA256SUMS").exists())]
with ledger.open("a") as f:
    print(json.dumps(entry), file=f)
print(entry, "total", round(used+entry["charge"], 4), file=sys.stderr)
sys.exit(status)
