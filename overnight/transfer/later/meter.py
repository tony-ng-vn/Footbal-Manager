"""Charge elapsed or child CPU, account for startup, reserve overhead."""
import json, os, resource, subprocess, sys, time
from pathlib import Path
d=Path(__file__).parent
log=Path(os.environ.get('LATER_LEDGER',d/'cpu.jsonl'))
used=sum(json.loads(line)['charge'] for line in log.read_text().splitlines()) if log.exists() else 0
cap=min(30,int(135-used-.12))
if cap<1: raise SystemExit('Reserved CPU exhausted')
def prepare():
    resource.setrlimit(resource.RLIMIT_CPU,(cap,cap+1))
start=time.monotonic()
print('admitted',sys.argv[1],time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),file=sys.stderr,flush=True)
try: status=subprocess.run(sys.argv[2:],timeout=cap,preexec_fn=prepare).returncode
except subprocess.TimeoutExpired: status=124
u=resource.getrusage(resource.RUSAGE_CHILDREN)
r=dict(job=sys.argv[1],utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),
    wall=round(time.monotonic()-start,4),cpu=round(u.ru_utime+u.ru_stime,4),status=status)
r['charge']=round(max(r['wall'],r['cpu'])+.12,4)
with log.open('a') as f: print(json.dumps(r),file=f)
print(r,'total',round(used+r['charge'],3),file=sys.stderr)
sys.exit(status)
