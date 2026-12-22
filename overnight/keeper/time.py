# Single admitted job. Account for the subprocess tree, failed attempts included.
import json, pathlib, resource, signal, subprocess, sys, time
log = pathlib.Path(__file__).with_name("cpu.jsonl")
used = sum(json.loads(row)["charge"] for row in log.read_text().splitlines()) if log.exists() else 0
import os
available = min(31, 94 - used)
if available < .6:
    raise SystemExit("Guarded budget spent")
status = 124
def stop(*args):
    raise SystemExit(124)
signal.signal(signal.SIGTERM,stop)
queued = time.time()-float(os.environ["QUEUED_AT"])
start = time.monotonic()
try:
    status = subprocess.run(sys.argv[2:],timeout=available).returncode
finally:
    child = resource.getrusage(resource.RUSAGE_CHILDREN)
    spent = child.ru_utime + child.ru_stime + time.process_time()
    wall = time.monotonic() - start
    row = dict(job=sys.argv[1],utc=time.strftime('%H:%M:%S',time.gmtime()),
               status=status,queueApprox=round(queued,2),wall=round(wall,4),cpu=round(spent,4),
               charge=round(max(wall,spent)+.20,4))
    with log.open('a') as out:
        print(json.dumps(row),file=out)
    print(row, "cumulative",round(used+row["charge"],4),file=sys.stderr)
sys.exit(status)
