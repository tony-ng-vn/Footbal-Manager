#!/bin/bash
set -eu
arm=$1
seed=$2
label=${3:-$arm}
node --single-threaded "$O/live.mjs" "$arm" live "$seed" > "$O/$label-$seed.json" 2>"$O/$label-$seed.log"
node --single-threaded "$O/live.mjs" "$arm" plain "$seed" > "$O/$label-$seed-plain.json"
python3 - "$O" "$label" "$seed" <<'PY'
import json,sys
from pathlib import Path
file=Path(sys.argv[1])/(sys.argv[2]+'-'+sys.argv[3])
read=lambda suffix:json.loads(Path(str(file)+suffix+'.json').read_text())
a,b=read(''),read('-plain')
for k in ['sampleHash','events','config']:assert a[k]==b[k],k
s=a['summary']
print(sys.argv[2:],a['sampleHash'][:12],s['finiteSteps'],s['all'],s['peak']['raw'],s['joint'],s['zeroPassive'])
PY
