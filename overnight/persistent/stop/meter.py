"""Run one serial batch after admission. Reserve room for process overhead."""
import json, os, resource, subprocess, sys, time
from pathlib import Path
log=Path(__file__).with_name('cpu.jsonl')
name,*command=sys.argv[1:]
spent=sum(json.loads(s)['charge'] for s in log.read_text().splitlines()) if log.exists() else 0
cap=min(26,int(100-spent))
if cap<1: raise SystemExit('Reserve exhausted')
resource.setrlimit(resource.RLIMIT_CPU,(cap,cap+1))
start=time.time()
try: rc=subprocess.call(command,timeout=cap+1)
except subprocess.TimeoutExpired: rc=124
cpu=resource.getrusage(resource.RUSAGE_CHILDREN)
cpu=cpu.ru_utime+cpu.ru_stime
wall=time.time()-start
charge=round(max(cpu,wall)+0.08,4)
row=dict(name=name,utc=time.strftime('%FT%TZ',time.gmtime(start)),cmd=command,rc=rc,cpu=round(cpu,5),wall=round(wall,4),charge=charge,total=round(spent+charge,4))
with log.open('a') as f: print(json.dumps(row),file=f)
print(name,rc,'CPU',row['cpu'],'s; cumulative conservative',row['total'],'s',file=sys.stderr)
if name=='seal' and rc==0:
    import runpy
    runpy.run_path(str(log.with_name('seal.py')),run_name='seal')
raise SystemExit(rc)
