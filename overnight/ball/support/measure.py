import os, pathlib, resource, subprocess, sys, time
from pathlib import Path
folder=Path(__file__).parent
begin=time.monotonic()
r=subprocess.run(sys.argv[2:])
wall=time.monotonic()-begin
u=resource.getrusage(resource.RUSAGE_CHILDREN)
self=resource.getrusage(resource.RUSAGE_SELF)
entry=f"{sys.argv[1]} {wall:.5f} {u.ru_utime+self.ru_utime:.5f} {u.ru_stime+self.ru_stime:.5f} {u.ru_maxrss} {r.returncode}"
with (folder/"usage.tsv").open("a") as f: print(entry,file=f)
print(entry,file=sys.stderr)
sys.exit(r.returncode)
