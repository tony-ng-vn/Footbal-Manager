from pathlib import Path
import sys,json
from log import append,details,read
group,feedback,decision,nxt=sys.argv[1:]
stats=read(group+'-stats.json')['stats']
append(dict(round=group,hypothesis='Will the frozen transfer decision retain both targets without adding falls?',
 change='Only the predeclared '+group+' inputs change. No rule changes.',
 command='paired.py '+group+' OUTPUT always delay strict contact transfer, then combine.py '+group,
 inputs=group+' in initial.json, both lanes on each case. Reversals and mirrors are paired diagnostics.',
 measured={n:details(report) for n,report in stats.items()},feedback=feedback,decision=decision,next=nxt))
