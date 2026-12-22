"""Admitted work only. Bound even a failed check and charge wall if higher."""
from pathlib import Path
import json,os,resource,subprocess,sys,time
log=Path(__file__).with_name('compute.jsonl')
spent=sum(json.loads(line)['charge'] for line in log.read_text().splitlines()) if log.exists() else 0
if spent >= 120: raise SystemExit('Stop. CPU reserve reached.')
env=dict(os.environ,UV_THREADPOOL_SIZE="1",GIT_OPTIONAL_LOCKS="0",RIPGREP_CONFIG_PATH="/dev/null",PYTHONDONTWRITEBYTECODE="1")
t=time.time()
room=37-(t-float(env.get('CLOCK_WAIT_START',t)))
limit=min(33,121-spent,room)
try:
 if limit < float(env.get('CLOCK_NEED',.25)):
  print('Queue used outer TTL. No payload started.',file=sys.stderr)
  code=75
 else:
  code=subprocess.run(sys.argv[1:],env=env,timeout=limit).returncode
except subprocess.TimeoutExpired: code=124
u=resource.getrusage(resource.RUSAGE_CHILDREN)
wall=time.time()-t
cpu=u.ru_utime+u.ru_stime
m=dict(utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(t)),cmd=sys.argv[1:],wall=round(wall,6),cpu=round(cpu,6),charge=round(max(wall,cpu),6),exit=code)
m.update(available=round(limit,3))
with log.open("a") as f: print(json.dumps(m),file=f)
print(f"payload {wall:.3f}s CPU {cpu:.3f}s total charge {spent+m['charge']:.3f}s exit {code}",file=sys.stderr)
sys.exit(code)
