"""Invoke inside the shared slot. No concurrent work or process pool."""
from pathlib import Path
import datetime as dt, resource, os, sys, json, time, subprocess
ledger=Path(__file__).with_name("cpu.jsonl")
def charge(row):
    # macOS may omit grandchildren from a shell's CPU accounting. Charge
    # the greater of its measured cost or in-slot duration. Run Node directly.
    return max(row["cpu"], row["wall"]) + .075
spent=sum(charge(json.loads(line)) for line in ledger.read_text().splitlines()) if ledger.exists() else 0
limit=min(22,int(80-spent))
if limit < 1: raise SystemExit('CPU reserve reached')
resource.setrlimit(resource.RLIMIT_CPU,(limit,limit))
os.environ.update(GIT_OPTIONAL_LOCKS='0', UV_THREADPOOL_SIZE='1', NODE_OPTIONS='--v8-pool-size=1', PYTHONDONTWRITEBYTECODE='1', RIPGREP_CONFIG_PATH='/dev/null')
t=time.monotonic()
rc=124
try:
    rc=subprocess.run(sys.argv[2:],timeout=23).returncode
finally:
    ru=resource.getrusage(resource.RUSAGE_CHILDREN)
    cpu=round(ru.ru_utime+ru.ru_stime+time.process_time(),6)
    row=dict(utc=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),label=sys.argv[1],status=rc,cpu=cpu,wall=round(time.monotonic()-t,3))
    row['chargedTotal']=round(spent+charge(row),6)
    with ledger.open('a') as f:print(json.dumps(row),file=f)
    print(row,file=sys.stderr)
sys.exit(rc)
