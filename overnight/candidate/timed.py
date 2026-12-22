"""Account for one owner in the shared serial limiter. Do not run directly."""
from pathlib import Path
import time, sys, resource, os, signal, subprocess as sp, json
here = Path(__file__).resolve().parent
log = here / "cpu.jsonl"
def bill(row):
    return max(row["charge"],row["wall"]+.15)
before = sum(bill(json.loads(line)) for line in log.read_text().splitlines()) if log.exists() else 0
if before >= 154:
    raise SystemExit("No reserve")
link = Path("node_modules")
created = None
start = time.monotonic()
status = 125
def stop(*_):
    raise SystemExit(124)
signal.signal(signal.SIGTERM,stop)
try:
    if not os.path.lexists(link) and os.environ.get("LAB_DEPS")=="1":
        target=Path(os.environ["WATCH_MODULES"]).resolve(strict=True)
        assert target.is_dir()
        link.symlink_to(target, target_is_directory=True)
        created=link.lstat().st_ino
    status=sp.run(sys.argv[2:],timeout=37).returncode
finally:
    if created is not None and link.is_symlink() and link.lstat().st_ino==created and link.readlink()==target:
        link.unlink()
    stats=resource.getrusage(resource.RUSAGE_CHILDREN)
    cpu=round(stats.ru_utime+stats.ru_stime+time.process_time(),4)
    entry=dict(job=sys.argv[1],utc=time.strftime("%H:%M:%S",time.gmtime()),status=status,wall=round(time.monotonic()-start,4),cpu=cpu,charge=round(cpu+0.15,4))
    entry["charge"]=round(bill(entry),4)
    with log.open("a") as out: print(json.dumps(entry),file=out)
    print(entry,"cumulative charge",round(before+entry["charge"],3),file=sys.stderr)
if status == 0 and sys.argv[1] == "seal":
    import runpy
    runpy.run_path(str(here/"seal.py"))
sys.exit(status)
