"""Run inside slot.py, accounting for each admitted command and its children."""
import json, os, resource, subprocess, sys, time, pathlib
log=pathlib.Path(__file__).with_name('cpu.jsonl')
start=time.monotonic()
prior=sum(json.loads(row)['charge'] for row in log.read_text().splitlines()) if log.exists() else 0
if prior>=119: raise SystemExit('Project CPU reserve reached')
modules=pathlib.Path('node_modules')
shared=os.environ.get('SKINNED_MODULES')
created=None
if shared and not os.path.lexists(modules):
    target=pathlib.Path(shared).resolve(strict=True)
    if not target.is_dir(): raise SystemExit('Missing shared dependencies')
    modules.symlink_to(target,target_is_directory=True)
    created=modules.lstat().st_ino
try:
    result=subprocess.run(sys.argv[2:])
finally:
    if created is not None and modules.is_symlink() and modules.lstat().st_ino==created and modules.readlink()==target:
        modules.unlink()
stats=resource.getrusage(resource.RUSAGE_CHILDREN)
record=dict(name=sys.argv[1],utc=time.strftime('%H:%M:%S',time.gmtime()),wall=round(time.monotonic()-start,3),cpu=round(stats.ru_utime+stats.ru_stime,4),status=result.returncode)
record['charge']=max(record['wall'],record['cpu'])
with log.open('a') as f: print(json.dumps(record),file=f)
print(record,'cumulative',round(prior+record['charge'],3),file=sys.stderr)
sys.exit(result.returncode)
