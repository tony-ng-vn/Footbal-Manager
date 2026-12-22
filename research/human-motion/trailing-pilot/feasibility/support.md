# Pair 10 trailing support

Times are ms from push for unchanged Recovery at .85 grip.
Prior trailing load at 318 ms was 736.402 N.
After anchor E (218 ms), support loss began at 436 ms (<20 N for 20 ms) and reload at 962 ms (>100 N for 50 ms).
The fall at 1312 ms matched the saved baseline.
Both rescues first changed control at 320 ms, 116 ms before baseline support loss.
The original gate at 400 ms also preceded loss, but no pulse there rescued the case.
Timing alone does not establish causation.

```bash
source cloud/env.sh
research/.venv/bin/python -B - <<'PY'
import sys
sys.path.insert(0, 'research/human-motion/trailing-pilot')
from pilot import run, surface, TEST, sustained
state, log, *_ = run(surface(.85), .85, TEST[5], None)
f = log[:, 3]
off = sustained(f < 20, 218//2, 10)
on = sustained(f > 100, off+10, 25)
print(f[318//2], 2*off, 2*on, state, 2*len(log))
PY
```
