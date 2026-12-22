"""Account all local experiment payloads after common low-load admission."""
import json, os, resource, subprocess, sys, time
from pathlib import Path
log=Path(__file__).with_name("cpu.jsonl")
queue=time.time()-float(os.environ["QUEUED_AT"])
with log.with_name("admissions.jsonl").open("a") as audit:
    print(json.dumps({"queue":round(queue,3),"utc":time.strftime("%Y-%m-%dT%H:%M:%SZ",time.gmtime()),"args":sys.argv[1:]}),file=audit)
limit=31.5 if any(a.endswith('/paired.mjs') for a in sys.argv) else 34
if queue>limit: raise SystemExit("Late slot, defer before starting a measurement.")
spent=sum(json.loads(s)["charge"] for s in log.read_text().splitlines()) if log.exists() else 0
cap=min(32,109-spent)
if cap<0.1: raise SystemExit("Local experiment budget exhausted")
env=dict(os.environ,UV_THREADPOOL_SIZE="1",GIT_OPTIONAL_LOCKS="0",RIPGREP_CONFIG_PATH="/dev/null",PYTHONDONTWRITEBYTECODE="1")
start=time.monotonic()
utc=time.strftime("%Y-%m-%dT%H:%M:%SZ",time.gmtime())
try:
    p=subprocess.run(sys.argv[1:],timeout=cap,env=env)
    status=p.returncode
except subprocess.TimeoutExpired:
    status=124
usage=resource.getrusage(resource.RUSAGE_CHILDREN)
duration=time.monotonic()-start
cpu=usage.ru_utime+usage.ru_stime
charge=round(max(cpu,duration)+0.055,5)
record=dict(utc=utc,cmd=sys.argv[1:],exit=status,cpu=cpu,wall=round(duration,5),charge=charge,total=round(spent+charge,5))
with log.open("a") as f: print(json.dumps(record),file=f)
print(f"job {duration:.3f}s, charged {spent+charge:.3f}s in all, status {status}",file=sys.stderr)
sys.exit(status)
