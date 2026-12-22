#!/bin/bash
# Run from anywhere using the same isolated checkout and local exchange folder.
set -euo pipefail
dir=$(cd "$(dirname "$0")" && pwd)
root="${EXPOSE_ROOT:-$EXPERIMENT_CHECKOUT}"
lab=research/phase1/expose
seal=0b6e0fec5ab08c2a53ac0d2eda6a35939c06258df017c62ca60b3d3a0eea071b
mode="${1:---check}"
case "$mode" in
  --check|--replay) ;;
  *) echo 'Use --check or --replay.' >&2; exit 2 ;;
esac
cd "$root"
expose_limited_run() {
  "$HOME/.local/bin/agent-process" run --name phase1-expose-replay --ttl 120 -- python3 "$dir/../slot.py" \
    python3 -B -c '
import os,resource,sys
resource.setrlimit(resource.RLIMIT_CPU,(22,22))
os.environ.update(GIT_OPTIONAL_LOCKS="0",UV_THREADPOOL_SIZE="1",NODE_OPTIONS="--v8-pool-size=1",PYTHONDONTWRITEBYTECODE="1")
os.execvp(sys.argv[1],sys.argv[1:])' "$@"
}
expose_limited_run python3 -B "$dir/manifest.py" --check
expose_limited_run python3 -B "$dir/review.py" --check
if [ "$mode" = --replay ]; then
  expose_limited_run node --test --test-concurrency=1 "$lab/score.test.mjs" tests/eleven-shape.test.ts tests/full-player.test.ts tests/turf.test.ts
  for block in crossA crossB live late controls ordinary; do
    expose_limited_run node --single-threaded "$lab/panel.mjs" verify "$dir" "$block" "$seal"
  done
  expose_limited_run node --single-threaded "$dir/detail.mjs" --check
fi
