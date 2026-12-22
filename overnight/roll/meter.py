"""Local accounting inside slot.py. No workers, 20 s process cap and a reserve."""
import json,os,resource,subprocess,sys,time
from pathlib import Path
path=Path(__file__).with_name('jobs.jsonl')
cpu=lambda r:r.ru_utime+r.ru_stime
spent=sum(max(j["wall"],j["cpu"])+0.10 for j in map(json.loads,path.read_text().splitlines())) if path.exists() else 0.0
cap=min(20,int(78-spent))
if cap<1: raise SystemExit('roll budget reserved')
resource.setrlimit(resource.RLIMIT_CPU,(cap,cap+1))
start=time.monotonic()
print("admitted to shared slot",time.time(),file=sys.stderr,flush=True)
with path.with_name("admitted.txt").open("a") as f:f.write(str(time.time())+" "+str(sys.argv[-1])+"\n")
if "ROLL_STARTED" in os.environ and time.time()-int(os.environ["ROLL_STARTED"]) + float(os.environ["ROLL_NEED"])>21:
 print("Insufficient lease after waiting, no test started",file=sys.stderr);sys.exit(125)
r=subprocess.run(sys.argv[1:])
usage=cpu(resource.getrusage(resource.RUSAGE_CHILDREN))+cpu(resource.getrusage(resource.RUSAGE_SELF))
with path.open('a') as f:f.write(json.dumps(dict(t=time.time(),arg=sys.argv[1:],wall=round(time.monotonic()-start,4),cpu=round(usage,5),status=r.returncode))+'\n')
print(f'roll job {usage:.3f} CPU s, conservative {spent+max(usage,time.monotonic()-start)+.10:.3f} s',file=sys.stderr)
sys.exit(r.returncode)
