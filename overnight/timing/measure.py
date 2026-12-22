"""Record one foreground payload, after admission by slot.py."""
import time,os,sys,subprocess,resource,json
from pathlib import Path
log=Path(__file__).with_name('compute.jsonl')
if log.exists():
    spent=sum(json.loads(line)['charge'] for line in log.read_text().splitlines())
else: spent=0
if spent>=138: raise SystemExit('CPU budget exhausted')
start=time.time()
env=dict(os.environ,UV_THREADPOOL_SIZE="1",GIT_OPTIONAL_LOCKS='0',RIPGREP_CONFIG_PATH='/dev/null')
p=subprocess.run(sys.argv[1:],env=env,timeout=min(33,138-spent))
u=resource.getrusage(resource.RUSAGE_CHILDREN)
wall=time.time()-start
charge=round(max(wall,u.ru_utime+u.ru_stime),5)
m=dict(utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(start)),cmd=sys.argv[1:],wall=round(wall,5),user=u.ru_utime,sys=u.ru_stime,charge=charge,exit=p.returncode)
with log.open('a') as f: print(json.dumps(m),file=f)
print(f"wall {wall:.3f}s cpu {u.ru_utime+u.ru_stime:.3f}s charged total {spent+charge:.3f}s exit {p.returncode}",file=sys.stderr)
sys.exit(p.returncode)
