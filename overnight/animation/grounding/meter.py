import json, os, resource, subprocess, sys, time
from pathlib import Path
ledger = Path(os.environ['G']) / 'cpu.jsonl'
spent = sum(json.loads(x)['cpu'] for x in ledger.read_text().splitlines()) if ledger.exists() else 0
left = min(int(96-spent), 34)
if left < 1: raise SystemExit('Budget exhausted')
resource.setrlimit(resource.RLIMIT_CPU,(left,left+1))
start = time.monotonic()
p = subprocess.run(sys.argv[2:])
u = resource.getrusage(resource.RUSAGE_CHILDREN)
item=dict(label=sys.argv[1],cpu=round(u.ru_utime+u.ru_stime,4),rss=u.ru_maxrss,wall=round(time.monotonic()-start,3),exit=p.returncode)
with ledger.open('a') as f: print(json.dumps(item),file=f)
print(item, 'total',round(spent+item['cpu'],3),file=sys.stderr)
sys.exit(p.returncode)
