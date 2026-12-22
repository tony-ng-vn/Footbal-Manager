#!/bin/bash
set -eu
tag=$1
old=$2
test ! -e "$C/$tag.html" && test ! -e "$C/$old.html"
cmp "$P/watch/Player Lab.html" "$C/Player Lab - Original.html"
node --single-threaded "$L/pack.mjs" "$C/$tag.html" "$C/episodes.json" > "$C/pack-$tag.log"
node --single-threaded "$L/verify.mjs" "$C/$tag.html" "$C/episodes.json" > "$C/parity-$tag.json"
python3 -B - "$tag" <<'PY'
import json,os,sys
from pathlib import Path
p=Path(os.environ["C"])
first=json.loads((p/"parity.json").read_bytes())
latest=json.loads((p/("parity-"+sys.argv[1]+".json")).read_bytes())
assert first["cases"]==latest["cases"]
print("Exact same four recordings and poses",latest["htmlSha256"])
PY
mv "$C/Player Lab.html" "$C/$old.html"
mv "$C/$tag.html" "$C/Player Lab.html"
