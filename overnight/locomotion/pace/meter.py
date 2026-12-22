"""Admitted by the shared slot. Charge child CPU plus a startup allowance."""
import datetime,json,os,pathlib,resource,subprocess,sys,time
path=pathlib.Path(__file__).with_name("cpu.jsonl")
used=sum(json.loads(s)["charge"] for s in path.read_text().splitlines()) if path.exists() else 0.
budget=min(38,int(138-used))
if budget<1:raise SystemExit("Stay within CPU reserve")
label,*cmd=sys.argv[1:]
resource.setrlimit(resource.RLIMIT_CPU,(budget,budget+1))
start=time.monotonic()
out=subprocess.run(cmd,env={**os.environ,"UV_THREADPOOL_SIZE":"1","NODE_OPTIONS":"--v8-pool-size=1","PYTHONDONTWRITEBYTECODE":"1"})
cpu=resource.getrusage(resource.RUSAGE_CHILDREN)
cost=cpu.ru_stime+cpu.ru_utime+time.process_time()
r=dict(label=label,utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),cmd=cmd,exit=out.returncode,cpu=round(cost,4),wall=round(time.monotonic()-start,4),charge=round(cost+.12,4),rss=cpu.ru_maxrss)
with path.open("a") as f:f.write(json.dumps(r)+'\n')
print(f"{label}: cpu={cost:.3f}, charged total={used+r['charge']:.3f}, maxrss={cpu.ru_maxrss}",file=sys.stderr)
sys.exit(out.returncode)
