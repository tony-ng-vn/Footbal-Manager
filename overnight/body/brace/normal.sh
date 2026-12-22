#!/bin/bash
set -eu
out="$(cd "$(dirname "$0")" && pwd)"
lab=research/phase1/body/brace
bash "$out/run.sh" "$lab/evidence.py" "$out/plant.json.gz" \
    "$out/final.json:2:transfer-primary,transfer-contrary" \
    "$out/reverse.json:1:transfer-primary,always-primary,always-contrary,delay-primary,delay-contrary" \
    "$out/reverse.json:2:contact-primary,transfer-primary,transfer-contrary" \
    "$out/final.json:3:transfer-contrary" > "$out/plant.txt"
