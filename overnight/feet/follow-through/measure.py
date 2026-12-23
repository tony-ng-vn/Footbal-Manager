"""Time one single-worker job after the batch limiter grants the slot."""
import time,os,sys,subprocess,resource,json
from pathlib import Path
t=time.monotonic()
env=dict(os.environ,OMP_NUM_THREADS="1",OPENBLAS_NUM_THREADS="1",MKL_NUM_THREADS="1",VECLIB_MAXIMUM_THREADS="1",UV_THREADPOOL_SIZE="1")
p=subprocess.run(sys.argv[1:],env=env)
u=resource.getrusage(resource.RUSAGE_CHILDREN)
m=dict(start_utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(time.time()-(time.monotonic()-t))),cmd=sys.argv[1:],wall_s=round(time.monotonic()-t,6),user_s=u.ru_utime,sys_s=u.ru_stime,exit=p.returncode)
with (Path(__file__).parent/'compute.jsonl').open('a') as f:
 print(json.dumps(m),file=f)
print(f"wall {m['wall_s']:.3f}, cpu {u.ru_utime+u.ru_stime:.3f} s, exit {p.returncode}",file=sys.stderr)
sys.exit(p.returncode)
