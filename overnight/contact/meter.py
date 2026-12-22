"""CPU and elapsed seconds after acquiring the single shared admission slot."""
from pathlib import Path
import json, os, resource, subprocess, sys, time
log = Path(__file__).with_name('compute.jsonl')
spent = sum(json.loads(line)['charge'] for line in log.read_text().splitlines()) if log.exists() else 0
if spent >= 145:
    raise SystemExit('Stop. Reserve for instrumentation and tools.')
env = dict(os.environ, UV_THREADPOOL_SIZE='1', GIT_OPTIONAL_LOCKS='0', PYTHONDONTWRITEBYTECODE='1', RIPGREP_CONFIG_PATH='/dev/null')
t = time.monotonic()
start = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
try:
    code = subprocess.run(sys.argv[1:], env=env, timeout=min(36, 146-spent)).returncode
except subprocess.TimeoutExpired:
    code = 124
def seconds(who):
    u = resource.getrusage(who)
    return u.ru_utime + u.ru_stime
wall = time.monotonic() - t
cpu = seconds(resource.RUSAGE_CHILDREN) + seconds(resource.RUSAGE_SELF)
charge = round(max(wall, cpu) + .06, 6)
with log.open('a') as f:
    print(json.dumps(dict(start=start, cmd=sys.argv[1:], cpu=round(cpu,6), elapsed=round(wall,6), charge=charge, exit=code)), file=f)
print(f'wall {wall:.3f}s CPU {cpu:.3f}s cumulative charge {spent+charge:.3f}s exit {code}',file=sys.stderr)
sys.exit(code)
