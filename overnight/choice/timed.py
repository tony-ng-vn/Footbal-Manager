"""Run via run.sh. Queue time is separate from admitted time."""
from pathlib import Path
import os, sys, signal, resource, subprocess as sp, time, json
here = Path(__file__).resolve().parent
log = here / 'cpu.jsonl'
prior = [json.loads(line) for line in log.read_text().splitlines()] if log.exists() else []
total = sum(row["charge"] for row in prior)
name = sys.argv[1]
hardware = name=="metal"
if hardware and any(row["job"]=="metal" for row in prior):
    sys.exit("Single hardware run already reserved.")
secs = min(29 if hardware else 26, 108-total)
if secs<.5 or hardware and secs<29:
    sys.exit("Insufficient compute reserve.")
status = 125
link = Path("node_modules")
created = None
def stop(*ignored):
    raise SystemExit(124)
signal.signal(signal.SIGTERM,stop)
start = time.monotonic()
try:
    if os.getenv("LAB_DEPS")=="1" and not os.path.lexists(link):
        target=Path(os.environ["WATCH_MODULES"]).resolve(strict=True)
        assert target.is_dir()
        link.symlink_to(target, target_is_directory=True)
        created=link.lstat().st_ino
    status = sp.run(sys.argv[2:],timeout=secs).returncode
except sp.TimeoutExpired:
    status = 124
finally:
    if created is not None and link.is_symlink() and link.lstat().st_ino==created and link.readlink()==target:
        link.unlink()
    stats = resource.getrusage(resource.RUSAGE_CHILDREN)
    cpu = stats.ru_utime+stats.ru_stime+time.process_time()
    wall = time.monotonic()-start
    entry=dict(job=name,utc=time.strftime("%H:%M:%S",time.gmtime()),status=status,wall=round(wall,4),cpu=round(cpu,4),charge=round(max(cpu,wall)+.2,4))
    if hardware:
        # Reserve the entire admitted limit even if the shell misses a grandchild.
        entry["charge"] = max(entry["charge"],30)
    with log.open("a") as file: print(json.dumps(entry),file=file)
    print(entry,"cumulative",round(total+entry["charge"],3),file=sys.stderr)
sys.exit(status)
