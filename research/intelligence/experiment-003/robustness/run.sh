#!/bin/bash
# Run from the repository root. Keep the arena's generated module local.
set -euo pipefail
source cloud/env.sh
dir=research/intelligence/experiment-003/robustness
scratch=$(mktemp -d "$dir/.run.XXXXXXXX")
trap 'rm -rf -- "$scratch"' EXIT
ln -s "$PWD"/{src,research,simulation-engine} "$scratch/"
case "${1:-}" in
  test) args=(--test --test-isolation=none "$scratch/$dir/probe.test.ts") ;;
  pilot|fresh) args=("$scratch/$dir/probe.ts" "$1") ;;
  *) echo 'Choose test, pilot or fresh.' >&2; exit 2 ;;
esac
export UV_THREADPOOL_SIZE=1
~/.local/bin/agent-process run --name "fm003-robust-$1" --ttl 900 -- nice -n 15 node \
  --single-threaded --v8-pool-size=1 --preserve-symlinks --preserve-symlinks-main "${args[@]}"
