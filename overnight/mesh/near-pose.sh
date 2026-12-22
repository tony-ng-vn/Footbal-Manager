set -eu
node --single-threaded "$M/near-pose.mjs" "$M/near-pose.json"
cd "$M"
python3 - <<'PY'
import json, exact
with open('near-pose.json') as f: d=json.load(f)
assert d['audit']['launch'] and not d['audit']['cut'] and d['audit']['maxError']==0
if d.get('first'): exact.verify(d['first']['hit'])
else:print('No additional direct positive witness. This cannot certify separation.')
PY
