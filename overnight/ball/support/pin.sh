set -eu
node --single-threaded "$OUT/pinned.mjs" pin 9855600 stock minimal review centreBlock > "$OUT/pin.log"
python3 - <<'PY'
from pathlib import Path
import json,os
p=Path(os.environ['OUT'])
for v in json.loads((p/'pin-squeeze-raw.json').read_text()):
 print(v['model'],len(v['groups']))
 for s in v['steps'][:15]:
  if v['model'] in ['stock','centreBlock']: print(s['step'],[round(x,6) for x in s['ball']['position'].values()],round(s['ball']['velocity']['z'],4),s['hits'],[round(d,4) for t,d in s['near']])
PY
