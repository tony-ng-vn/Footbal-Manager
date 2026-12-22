set -eu
python3 "$M/freeze.py" check
node --single-threaded "$M/diagnostic.mjs" "$1"
cd "$M"
python3 - "$1" <<'PY'
import sys,json,exact
name=sys.argv[1]
with open(name+'-diagnostic.json') as f:r=json.load(f)
with open(name+'.json') as f:s=json.load(f)
assert r['hash']==s['hash'] and r['ids']==s['strict']['risk']['ids']
assert r['audit']['maxError']==0
if r.get('first'):exact.verify(r['first']['hit'])
else:print('No positive. Original result stands. No inference about clearance from sampling.')
PY
