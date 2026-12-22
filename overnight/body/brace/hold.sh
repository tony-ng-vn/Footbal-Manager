#!/bin/bash
set -eu
out="$(cd "$(dirname "$0")" && pwd)"
lab=research/phase1/body/brace
bash "$out/run.sh" "$lab/evidence.py" "$out/receive.json.gz" \
    "$out/settle.json:0:transfer-primary,late_support-primary" \
    "$out/settle.json:2:always-primary,transfer-primary,late-primary,late_support-primary" > "$out/receive.txt"
