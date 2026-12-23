"""Serial admission under slot.py. Count max(wall, CPU), plus a wrapper allowance."""
import datetime, json, os, resource, subprocess, sys, time
from pathlib import Path
ledger=Path(__file__).parent/'cpu.jsonl'
used=sum(json.loads(row)['charge'] for row in ledger.read_text().splitlines()) if ledger.exists() else 0
cap=min(28,int(128-used-.38))
if cap<1: raise SystemExit('Budget reserved for overhead.')
remaining=31-(time.time()-int(os.environ["MESH_STARTED"]))
if remaining<float(os.environ.get("MESH_MIN_S",0)): raise SystemExit("Too little time left after queueing for this measurement.")
cap=max(1,min(cap,int(remaining)))
def prepare():
    resource.setrlimit(resource.RLIMIT_CPU,(cap,cap+1))
print("admitted",sys.argv[1],datetime.datetime.now(datetime.timezone.utc).isoformat(),file=sys.stderr,flush=True)
start=time.monotonic()
try: status=subprocess.run(sys.argv[2:],timeout=cap,preexec_fn=prepare).returncode
except subprocess.TimeoutExpired: status=124
u=resource.getrusage(resource.RUSAGE_CHILDREN)
r=dict(job=sys.argv[1],utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),wall=round(time.monotonic()-start,4),
       cpu=round(u.ru_utime+u.ru_stime,4),status=status)
r['charge']=round(max(r['wall'],r['cpu'])+.38,4)
with ledger.open('a') as f: print(json.dumps(r),file=f)
print(r,'total',round(used+r['charge'],3),file=sys.stderr)
sys.exit(status)
