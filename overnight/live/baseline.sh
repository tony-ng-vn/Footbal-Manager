#!/bin/bash
set -euo pipefail
node --version
python3 -B - "$P/delivery/passes.csv" <<'PY'
import csv,sys
rows=list(csv.DictReader(open(sys.argv[1])))
assert not any(9882000<=int(r['seed'])<9883000 for r in rows)
print('Delivery range false match at line 310:',{k:rows[308][k] for k in ['seed','intended','choice','decision']})
PY
temp=$(mktemp -d "$L/demo.XXXXXXXX")
trap 'rm -f "$temp/prior.html"; rmdir "$temp"' EXIT
U=research/phase1/duel
node --single-threaded "$U/pack.mjs" "$E" "$temp/prior.html"
cmp "$temp/prior.html" "$D/First touch.html"
node --single-threaded "$U/bundle.mjs" "$temp/prior.html"
echo "Verified the unmodified CLI offline replay byte for byte."
