"""Count CPU of the job and all waited-for descendants, excluding slot wait."""
import resource,sys,time,subprocess,os
t0=time.monotonic()
r=subprocess.run(sys.argv[2:])
c=resource.getrusage(resource.RUSAGE_CHILDREN)
with open(sys.argv[1],"w") as f:
 print("real %.3f\nuser %.3f\nsys %.3f"%(time.monotonic()-t0,c.ru_utime,c.ru_stime),file=f)
sys.exit(r.returncode)
