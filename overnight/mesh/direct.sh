set -eu
for item in direct direct-earlier; do
  if [ "$item" = direct ]; then f=0.5206289291381836; else f=0.5205; fi
  node --single-threaded "$T/run.mjs" "$M/$item.json" focus pose "$M/principal.json" "$f"
  python3 "$T/proof.py" "$M/$item.json" > "$M/$item-proof.json"
  cat "$M/$item-proof.json"
done
cd "$M"
python3 - <<'PY'
import json
def get(name):
    with open(name+'.json') as f: return json.load(f)
r=get('direct')
e=get('near-pose')
h=r['direct']
a,b=h['pair']
assert r['audit']==e['audit'] and h['time']==e['first']['time'] and h['ball']==e['first']['ball']
assert a['points'][1:]==e['first']['hit']['segment'] and b['points']==e['first']['hit']['triangle']
assert get('direct-proof')['result']=='posed crossing'
assert get('direct-earlier-proof')['result']=='no positive witness'
print('Native endpoint bytes match the separate Three edge reader. Earlier absence is inconclusive.')
PY
