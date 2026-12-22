"""Run after slot.py admission. One direct command, bounded even if V8 stalls."""
import datetime, json, math, os, pathlib, resource, subprocess, sys, time
here = pathlib.Path(__file__).resolve().parent
path = here / "cpu.jsonl"
spent = sum(json.loads(row)["charged"] for row in path.read_text().splitlines()) if path.exists() else 0
limit = min(36, math.floor(219 - spent))
if limit < 1:
    raise SystemExit("CPU allowance exhausted")
env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1", UV_THREADPOOL_SIZE="1", RUNLINE_OUT=str(here))
start = time.monotonic()
cmd = sys.argv[1:]
def bound():
    resource.setrlimit(resource.RLIMIT_CPU, (limit, limit + 1))
try:
    rc = subprocess.run(cmd, timeout=37, preexec_fn=bound, env=env).returncode
except subprocess.TimeoutExpired:
    rc = 124
usage = resource.getrusage(resource.RUSAGE_CHILDREN)
own = resource.getrusage(resource.RUSAGE_SELF)
cpu = usage.ru_utime + usage.ru_stime + own.ru_utime + own.ru_stime
debit = math.ceil(cpu * 1000) / 1000 + .10
record = dict(end=datetime.datetime.now(datetime.timezone.utc).isoformat(), cmd=cmd, exit=rc,
              seconds=round(time.monotonic()-start,4), cpu=round(cpu,5), charged=round(debit,3), total=round(spent+debit,3))
with path.open("a") as log:
    log.write(json.dumps(record) + "\n")
print(f"Job {rc} used {cpu:.3f}s CPU, {record['seconds']}s wall. Cumulative charge {spent + debit:.2f}s.",file=sys.stderr)
sys.exit(rc)
