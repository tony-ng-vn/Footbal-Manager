#!/usr/bin/env bash
# The minute is data only. Run the archived football simulation separately.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
source cloud/env.sh
set -u
lab=research/receiver-scanning
engine=7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e
evidence=95fe0836eb9194ff941a1879139892b937703212
source "$lab/study-engine.sh" --library
prepare_receiver_engine "$engine"
for name in minute rebound; do
  git show "$evidence:$name.json.gz" > "$fixture/$name.json.gz"
done
node --test "$trial/full-pitch/sightings.test.ts"
node --single-threaded "$trial/full-pitch/verify.mjs" "$fixture/minute.json.gz"
