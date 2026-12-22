"""Only run through run.sh and the shared limiter."""
import json, pathlib, resource, signal, subprocess, sys, time
log = pathlib.Path(__file__).with_name("cpu.jsonl")
used = sum(json.loads(row)["charge"] for row in log.read_text().splitlines()) if log.exists() else 0
available = min(29, 112 - used)
if available < 0.8:
    raise SystemExit("No CPU reserve left")
status = 125
start = time.monotonic()
def stop(*args):
    raise SystemExit(124)
signal.signal(signal.SIGTERM,stop)
try:
    status = subprocess.run(sys.argv[2:],timeout=available).returncode
finally:
    cpu = resource.getrusage(resource.RUSAGE_CHILDREN)
    spent = cpu.ru_utime + cpu.ru_stime + time.process_time()
    wall = time.monotonic() - start
    entry = dict(job=sys.argv[1], utc=time.strftime('%H:%M:%S',time.gmtime()),
                 status=status, wall=round(wall,4), cpu=round(spent,4),
                 charge=round(max(wall,spent)+0.20,4))
    with log.open('a') as out:
        print(json.dumps(entry),file=out)
    print(entry,"cumulative charge",round(used+entry['charge'],3),file=sys.stderr)
sys.exit(status)
