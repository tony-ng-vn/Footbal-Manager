import datetime, json, os, resource, runpy, sys, time
from pathlib import Path
log=Path(__file__).with_name("cpu.jsonl")
spent=sum(json.loads(x)["cpu_s"] for x in log.read_text().splitlines()) if log.exists() else 0
assert spent<175
resource.setrlimit(resource.RLIMIT_CPU,(min(35,int(180-spent)),min(36,int(181-spent))))
begin=time.monotonic()
import signal
def expire_job(signum, frame):
    raise SystemExit(124)
signal.signal(signal.SIGTERM, expire_job)
sys.argv.pop(0)
cmd=sys.argv.copy()
ok=False
try:
    sys.path[0]=str(Path(cmd[0]).resolve().parent)
    if cmd[0]=="-m":
        sys.argv.pop(0)
        runpy.run_module(cmd[1],run_name="__main__",alter_sys=True)
    elif cmd[0]=="-":
        sys.path[0]=os.getcwd()
        exec(compile(sys.stdin.read(),"<stdin>","exec"),{"__name__":"__main__"})
    else:
        runpy.run_path(cmd[0],run_name="__main__")
    ok=True
except SystemExit as e:
    ok=not e.code
    raise
finally:
    c=resource.getrusage(resource.RUSAGE_CHILDREN)
    cpu=round(time.process_time()+c.ru_utime+c.ru_stime,5)
    r=dict(utc=datetime.datetime.now(datetime.UTC).isoformat(),cpu_s=cpu,wall_s=round(time.monotonic()-begin,4),args=cmd,ok=ok)
    with log.open("a") as f: print(json.dumps(r),file=f)
    print(f"batch CPU {cpu:.3f}s, wall {r['wall_s']:.3f}s, aggregate CPU {spent+cpu:.3f}s",file=sys.stderr)
