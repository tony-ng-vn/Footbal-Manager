#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ ! -x .venv/bin/python ]]; then
  uv venv --python python3 .venv
fi
uv pip install --python .venv/bin/python --requirement requirements.txt
.venv/bin/python -c 'import mujoco; print("MuJoCo", mujoco.__version__)'
