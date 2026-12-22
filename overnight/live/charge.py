"""Bound payload and account for successful and failed jobs inside the shared slot."""
from pathlib import Path
import json, os, resource, subprocess, sys, time
here=Path(__file__).resolve().parent
log=here/'cpu.jsonl'
spent=sum(json.loads(row)['charge'] for row in log.read_text().splitlines()) if log.exists() else 0
start=time.time()
budget=min(39-(start-int(os.environ['ADMISSION_START'])),190-spent)
if budget<1: raise SystemExit('Insufficient time after admission')
modules=Path('node_modules')
created=None
status=125
try:
    if not os.path.lexists(modules):
        target=Path(os.environ['SKINNED_MODULES']).resolve(strict=True)
        if not target.is_dir(): raise SystemExit('Missing shared dependencies')
        modules.symlink_to(target,target_is_directory=True)
        created=modules.lstat().st_ino
    status=subprocess.run(sys.argv[2:],timeout=budget).returncode
except subprocess.TimeoutExpired:
    status=124
finally:
    if created and modules.is_symlink() and modules.lstat().st_ino==created and modules.readlink()==target:
        modules.unlink()
    m=resource.getrusage(resource.RUSAGE_CHILDREN)
    cost=dict(test=sys.argv[1],utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(start)),wall=round(time.time()-start,4),cpu=round(m.ru_utime+m.ru_stime,4),status=status)
    cost['charge']=max(cost['wall'],cost['cpu'])
    with log.open('a') as f: print(json.dumps(cost),file=f)
    print(cost,'charged',round(spent+cost['charge'],3),file=sys.stderr)
sys.exit(status)
