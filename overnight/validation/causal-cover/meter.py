"""Charge one admitted request. The parent limiter owns the low-priority slot."""
import json,os,sys,time,subprocess,resource
from pathlib import Path
ledger = Path(__file__).with_name('cpu.jsonl')
used = sum(json.loads(s)['cpu'] for s in ledger.read_text().splitlines()) if ledger.exists() else 0
limit = min(35, int(115-used))
if limit < 1: raise SystemExit('Stop and save within reserve')
resource.setrlimit(resource.RLIMIT_CPU,(limit,limit))
start = time.monotonic()
env = {**os.environ,'NODE_OPTIONS':'--v8-pool-size=1','UV_THREADPOOL_SIZE':'1','RIPGREP_CONFIG_PATH':'/dev/null','PYTHONDONTWRITEBYTECODE':'1'}
code = 124
try:
    code = subprocess.run(sys.argv[2:],env=env,timeout=38).returncode
finally:
    cost=resource.getrusage(resource.RUSAGE_CHILDREN)
    cpu=round(cost.ru_utime+cost.ru_stime+time.process_time(),5)
    entry=dict(utc=time.strftime('%FT%TZ',time.gmtime()),label=sys.argv[1],code=code,cpu=cpu,
               wall=round(time.monotonic()-start,3),total=round(used+cpu,5))
    with ledger.open('a') as out: print(json.dumps(entry),file=out)
    print(entry,file=sys.stderr)
sys.exit(code)
