"""One admitted batch. Count the larger of wall or CPU time conservatively."""
import sys, subprocess, time, json, resource, datetime
from pathlib import Path
log=Path(__file__).with_name("compute.jsonl")
used=sum(json.loads(x)["charge"] for x in log.read_text().splitlines()) if log.exists() else 0
limit=min(31,134-used)
if limit<0.1: raise SystemExit("No batch budget")
start=time.monotonic()
when=datetime.datetime.now(datetime.timezone.utc).isoformat()
try: status=subprocess.run(sys.argv[1:], timeout=limit).returncode
except subprocess.TimeoutExpired: status=124
usage=resource.getrusage(resource.RUSAGE_CHILDREN)
wall=time.monotonic()-start
cpu=usage.ru_utime+usage.ru_stime
charge=max(wall,cpu)+.055
with log.open("a") as f: print(json.dumps(dict(utc=when,args=sys.argv[1:],wall=wall,cpu=cpu,charge=charge,cumulative=charge+used,status=status)),file=f)
print(f"{cpu:.3f} CPU s, {wall:.3f} wall s, {used+charge:.3f} s charged so far, status {status}",file=sys.stderr)
sys.exit(status)
