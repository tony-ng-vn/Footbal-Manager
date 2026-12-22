"""Single admitted command. Charge checks and failed attempts as well as trials."""
import datetime, json, math, os, pathlib, resource, subprocess, sys, time
here=pathlib.Path(__file__).resolve().parent
path=here/'cpu.jsonl'
spent=sum(json.loads(x)['charge'] for x in path.read_text().splitlines()) if path.exists() else 0
limit=min(35,math.floor(172-spent))
if limit<1: raise SystemExit('Out of CPU allowance')
start=time.monotonic()
def bound():
    resource.setrlimit(resource.RLIMIT_CPU,(limit,limit+1))
env=dict(os.environ, UV_THREADPOOL_SIZE='1', PYTHONDONTWRITEBYTECODE='1', GATHER=str(here))
cmd=sys.argv[1:]
if cmd[0]=='node': cmd[1:1]=['--single-threaded','--v8-pool-size=1']
rc=125
try:
    rc=subprocess.run(cmd, preexec_fn=bound, timeout=36, env=env).returncode
except subprocess.TimeoutExpired:
    rc=124
finally:
    used=sum(v.ru_utime+v.ru_stime for v in [resource.getrusage(resource.RUSAGE_CHILDREN),resource.getrusage(resource.RUSAGE_SELF)])
    charge=math.ceil(used*1000)/1000+.16
    row=dict(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),cmd=cmd,code=rc,wall=round(time.monotonic()-start,3),cpu=round(used,5),charge=round(charge,3),total=round(spent+charge,3))
    with path.open('a') as f: f.write(json.dumps(row)+'\n')
    print(f"Job exit {rc}, CPU {used:.3f}s, wall {row['wall']}s, total charge {spent+charge:.3f}s",file=sys.stderr)
sys.exit(rc)
