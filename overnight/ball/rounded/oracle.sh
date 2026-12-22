set -eu
export PYTHONDONTWRITEBYTECODE=1
exec "$(git rev-parse --git-common-dir)/../research/.venv/bin/python" -B "$OUT/oracle.py" "$@"
