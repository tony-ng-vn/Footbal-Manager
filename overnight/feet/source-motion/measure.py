"""Account for a short serial job after the pressure check and shared lock."""
import json,os,resource,subprocess,sys,time
from pathlib import Path
log=Path(__file__).with_name("compute.jsonl")
beg=time.monotonic()
start=time.strftime("%Y-%m-%dT%H:%M:%SZ",time.gmtime())
env={**os.environ,"UV_THREADPOOL_SIZE":"1","PYTHONDONTWRITEBYTECODE":"1","BLIS_NUM_THREADS":"1","NUMBA_NUM_THREADS":"1"}
used=sum(max(j['wall_s'],j['cpu_s']) if j.get('grouped') else j['cpu_s'] for j in map(json.loads,log.read_text().splitlines())) if log.exists() else 0.
if used>=117: raise SystemExit("CPU budget reached")
try: code=subprocess.run(sys.argv[1:],env=env,timeout=min(39,117-used)).returncode
except subprocess.TimeoutExpired: code=124
u=resource.getrusage(resource.RUSAGE_CHILDREN)
job=dict(start=start,wall_s=round(time.monotonic()-beg,6),cpu_s=round(u.ru_utime+u.ru_stime,6),exit=code,cmd=sys.argv[1:])
with log.open('a') as f: print(json.dumps(job),file=f)
print(f"wall {job['wall_s']:.3f} cpu {job['cpu_s']:.3f} used {used+job['cpu_s']:.3f} exit {code}",file=sys.stderr)
sys.exit(code)
