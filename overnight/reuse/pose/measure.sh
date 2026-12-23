#!/bin/bash
set -euo pipefail
out=$(cd "$(dirname "$0")" && pwd)
base=$(cd "$out/../.." && pwd)
export TMPDIR="$out"
export POSE_SAMPLE="$base/receipts/sample_1925299_phase406.jsonl.gz"
export POSE_EPISODES="$base/candidate/episodes.json"
export POSE_JOINT="$base/Joint.patch"
job="$1"
shift
node_path="$HOME/.nvm/versions/node/v24.13.0/bin/node"
bash "$out/run.sh" "$job" "$node_path" --single-threaded "$@"
