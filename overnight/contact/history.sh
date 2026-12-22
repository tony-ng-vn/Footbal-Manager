#!/bin/bash
set -eu
dest=${OUT:-$O/results}
function contactNodeRun {
 node --single-threaded --import "$O/local.mjs" "$@"
}
contactNodeRun "$O/replay.mjs" 1 "$dest/history.json.gz" > "$dest/history.txt"
python3 -B "$O/ordered-audit.py" "$dest/history.json.gz" "$dest/ledger.json" > "$dest/ledger.txt"
contactNodeRun "$O/splits.mjs" "$dest/splits.json.gz" > "$dest/splits.txt"
contactNodeRun "$O/sensitivity.mjs" "$dest/sensitivity.json.gz" > "$dest/sensitivity.txt"
contactNodeRun "$O/weak.mjs" "$dest/weak.json.gz" > "$dest/weak.txt"
contactNodeRun "$O/skin.mjs" "$dest/history.json.gz" "$dest/skin.json.gz" > "$dest/skin.txt"
