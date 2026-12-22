"""One short, serial, admitted proof. Keep a margin for process and limiter overhead."""
import datetime,json,os,resource,subprocess,sys,time
from pathlib import Path
ledger=Path(__file__).with_name('cpu.jsonl')
used=sum(json.loads(x)['cpu'] for x in ledger.read_text().splitlines()) if ledger.exists() else 0
limit=min(33,int(149-used))
if limit<1 or time.time()>=datetime.datetime(2026,12,22,12,59,20,tzinfo=datetime.timezone.utc).timestamp():
    raise SystemExit('Stop and preserve budget')
start=time.monotonic()
env={**os.environ,'GIT_OPTIONAL_LOCKS':'0','NODE_OPTIONS':'--v8-pool-size=1','UV_THREADPOOL_SIZE':'1','PYTHONDONTWRITEBYTECODE':'1','RIPGREP_CONFIG_PATH':'/dev/null'}
resource.setrlimit(resource.RLIMIT_CPU,(limit,limit))
status=124
try:
    status=subprocess.run(sys.argv[2:],env=env,timeout=34).returncode
finally:
    child=resource.getrusage(resource.RUSAGE_CHILDREN)
    cost=round(child.ru_utime+child.ru_stime+time.process_time(),5)
    row=dict(utc=time.strftime('%FT%TZ',time.gmtime()),label=sys.argv[1],status=status,cpu=cost,total=round(used+cost,5),wall=round(time.monotonic()-start,3))
    with ledger.open('a') as f: print(json.dumps(row),file=f)
    print(row,file=sys.stderr)
sys.exit(status)
