"""Record admitted child CPU including descendants. Run only after slot.py."""
import resource, time, sys, subprocess, json
from pathlib import Path
log = Path(__file__).with_name("cpu.jsonl")
name, *cmd = sys.argv[1:]
prior = sum(json.loads(s)["cpu"] for s in log.read_text().splitlines()) if log.exists() else 0
if prior > 108: raise SystemExit("Reserve exhausted")
resource.setrlimit(resource.RLIMIT_CPU, (min(14,int(116-prior)), min(15,int(117-prior))))
start = time.time()
rc = subprocess.call(cmd)
r = resource.getrusage(resource.RUSAGE_CHILDREN)
cost = r.ru_utime + r.ru_stime
row = dict(job=name, cmd=cmd, utc=time.strftime("%FT%TZ",time.gmtime(start)),wall=round(time.time()-start,4),cpu=round(cost,5),total=round(prior+cost,5),rc=rc)
with log.open('a') as file: print(json.dumps(row),file=file)
print(f"{name} rc={rc}, CPU {cost:.3f}s, total {prior+cost:.3f}s",file=sys.stderr)
raise SystemExit(rc)
