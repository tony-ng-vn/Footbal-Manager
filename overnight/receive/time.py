"""Time only this team's local jobs inside the shared limiter."""
import json,os,resource,subprocess,sys,time
from pathlib import Path
out = Path(__file__).parent
history = out/'cpu.jsonl'
used = sum(json.loads(line)['cpu'] for line in history.read_text().splitlines()) if history.exists() else 0
if used >= 1350: raise SystemExit('CPU margin reached')
start=time.time()
os.environ.update(OPENBLAS_NUM_THREADS='1',MKL_NUM_THREADS='1',OMP_NUM_THREADS='1',UV_THREADPOOL_SIZE='1',VECLIB_MAXIMUM_THREADS='1')
ret = subprocess.call(sys.argv[1:])
r=resource.getrusage(resource.RUSAGE_CHILDREN)
cpu=round(r.ru_utime+r.ru_stime,4)
with history.open('a') as f: f.write(json.dumps(dict(start=start,seconds=time.time()-start,cpu=cpu,command=sys.argv[1:],code=ret))+'\n')
print(f'job CPU {cpu}s; cumulative {used+cpu:.2f}s',file=sys.stderr)
raise SystemExit(ret)
