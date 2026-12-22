import json, os, resource, subprocess, sys, time
from pathlib import Path
path = Path(__file__).with_name('cpu.jsonl')
used = sum(max(row['cpu'],row['elapsed']) for row in map(json.loads, path.read_text().splitlines())) if path.exists() else 0
limit = min(30, int(140 - used))
if limit < 1: raise SystemExit('Stop at CPU reserve.')
resource.setrlimit(resource.RLIMIT_CPU, (limit, limit))
started = time.monotonic()
label, *args = sys.argv[1:]
proc = subprocess.run(args, env={**os.environ, 'UV_THREADPOOL_SIZE':'1', 'NODE_OPTIONS':'--v8-pool-size=1'})
cost=resource.getrusage(resource.RUSAGE_CHILDREN)
cpu = round(cost.ru_utime + cost.ru_stime + time.process_time(), 4)
with path.open('a') as f: f.write(json.dumps(dict(label=label,code=proc.returncode,cpu=cpu,elapsed=round(time.monotonic()-started,3),total=round(used+max(cpu,time.monotonic()-started),4)))+'\n')
print('%s cost %.3fs, total %.3fs'%(label,cpu,used+cpu),file=sys.stderr)
sys.exit(proc.returncode)
