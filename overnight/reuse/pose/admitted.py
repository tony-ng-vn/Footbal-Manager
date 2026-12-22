"""Only run after slot.py grants the shared slot and checks the load."""
import os, signal, sys, time
signal.alarm(30)
print("admitted",time.strftime("%Y-%m-%dT%H:%M:%SZ",time.gmtime()),flush=True)
os.execvp(sys.argv[1],sys.argv[1:])
