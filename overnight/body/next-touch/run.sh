#!/bin/bash
set -eu
out="$(cd "$(dirname "$0")" && pwd)"
py=$REPO/research/.venv/bin/python
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 BLIS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 NUMEXPR_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
exec ~/.local/bin/agent-process run --name phase1-body-touch --ttl 45 -- python3 "$out/../../slot.py" "$py" -B "$out/meter.py" "$@"
