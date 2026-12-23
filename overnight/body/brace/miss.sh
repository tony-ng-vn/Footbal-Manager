#!/bin/bash
set -eu
out="$(cd "$(dirname "$0")" && pwd)"
lab=research/phase1/body/brace
bash "$out/run.sh" "$lab/evidence.py" "$out/misses.json.gz" \
    "$out/quiet.json:3:transfer-primary" "$out/quiet.json:4:transfer-primary" \
    "$out/final.json:12:transfer-primary" > "$out/misses.txt"
