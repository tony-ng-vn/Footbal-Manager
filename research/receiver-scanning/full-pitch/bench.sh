#!/usr/bin/env bash
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
source cloud/env.sh
set -u
lab=research/receiver-scanning
source "$lab/study-engine.sh" --library
prepare_receiver_engine 7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e
match="$fixture/7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e/src/eleven/match.ts"
prepare_receiver_engine b029c82a1bc9d2193959f70e5de95588d8360aa8
git show 95fe0836eb9194ff941a1879139892b937703212:minute.json.gz > "$fixture/minute.json.gz"
out=artifacts/scanning/full-pitch
mkdir -p "$out"
case "${1:-time}" in
  time) flags=(--single-threaded) ;;
  profile) flags=(--single-threaded --cpu-prof "--cpu-prof-dir=$out") ;;
  *) echo 'Use time or profile.' >&2; exit 2 ;;
esac
node "${flags[@]}" "$trial/full-pitch/bench.mjs" "$fixture/minute.json.gz" "$match" "${1:-time}" > "$fixture/timing.json"
mv "$fixture/timing.json" "$out/${1:-time}.json"
