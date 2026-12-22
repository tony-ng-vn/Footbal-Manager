#!/bin/bash
set -euo pipefail
temp=$(mktemp -d "$C/regenerate.XXXXXX")
trap 'rm -f "$temp/episode.json" "$temp/before" "$temp/after"; rmdir "$temp"' EXIT
python3 -B "$C/export.py"
node --single-threaded "$C/receipt-check.mjs" > "$C/receipt-check.log"
python3 -B - "$C" "$temp" <<'PY'
import json,sys
from pathlib import Path
c,t=map(Path,sys.argv[1:])
for name in ('before','after'):
  raw=[]
  for group in ('development','held'):
    raw.extend(json.loads((c/(group+'-'+name+'.temp')).read_bytes()))
  # Preserve V8's exact numeric spelling and property order for the actual comparison.
  parts=[(c/(group+'-'+name+'.temp')).read_bytes().strip()[1:-1] for group in ('development','held')]
  (t/name).write_bytes(b'['+b','.join(parts)+b']\n')
  assert json.loads((t/name).read_bytes())==raw
PY
node --single-threaded "$L/compare.mjs" "$temp/episode.json" "$temp/before" "$temp/after" > /dev/null
cmp "$temp/episode.json" "$C/episodes.json"
echo 'Fresh paired summary from all saved raw receipts is byte identical.'
for file in "$L"/*.mjs; do node --single-threaded --check "$file"; done
for file in "$L"/*.sh; do bash -n "$file"; done
echo 'All final JavaScript and shell scripts parsed.'
