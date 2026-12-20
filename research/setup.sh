#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

# Keep the original body environment independent of the larger CPU trainer.
# uv audits installed versions against the current pins before fetching wheels.
install_lab() (
  cd "$1"
  if [[ ! -e .venv && ! -L .venv ]]; then
    UV_VENV_SEED=0 uv venv --python 3.12 .venv
  elif ! .venv/bin/python -I -c 'import sys; sys.exit(sys.version_info[:2] != (3, 12) or sys.prefix == sys.base_prefix)'; then
    echo "Expected a Python 3.12 virtual environment at $PWD/.venv. Move it aside to rebuild." >&2
    exit 1
  fi
  uv pip install --no-build --python .venv/bin/python -r requirements.txt
  uv pip check --python .venv/bin/python
)

case "$*" in
  "") install_lab . ;;
  --intelligence) install_lab intelligence ;;
  --all) install_lab .; install_lab intelligence ;;
  *) echo 'Usage: ./research/setup.sh [--intelligence|--all]' >&2; exit 2 ;;
esac
