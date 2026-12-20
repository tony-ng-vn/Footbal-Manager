#!/usr/bin/env bash
# The minute is data only. Run the archived football simulation separately.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
source cloud/env.sh
set -u
lab=research/receiver-scanning
engine=7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e
evidence=95fe0836eb9194ff941a1879139892b937703212
case "${1:-check}" in
  check|measure) ;;
  *) echo 'Use check or measure.' >&2; exit 2 ;;
esac
source "$lab/study-engine.sh" --library
prepare_receiver_engine "$engine"
for name in minute rebound; do
  git show "$evidence:$name.json.gz" > "$fixture/$name.json.gz"
done
node --test "$trial/full-pitch/sightings.test.ts"
node --single-threaded "$trial/full-pitch/verify.mjs" "$fixture/minute.json.gz"
node --single-threaded "$trial/full-pitch/measure.ts" "$fixture/minute.json.gz" "$fixture/rebound.json.gz" > "$fixture/sightings.json"
# Expose the original pure decision only in an extra temporary module.
# This preserves the live source as well as the original exported file.
src="$fixture/$engine/src/eleven"
test ! -e "$src/inspect-support.ts"
cat "$src/decisions.ts" > "$src/inspect-support.ts"
printf '\nexport { support }\n' >> "$src/inspect-support.ts"
node --single-threaded "$trial/full-pitch/requests.mjs" "$fixture/minute.json.gz" "$fixture/sightings.json" > "$fixture/requests.json"
node --single-threaded "$trial/full-pitch/clips.mjs" "$fixture/minute.json.gz" "$fixture/requests.json" > "$fixture/moments.json"
out=artifacts/scanning/full-pitch
mkdir -p "$out"
if [[ "${1:-check}" == check ]]; then
  cmp "$fixture/sightings.json" "$lab/full-pitch/results.json"
  cmp "$fixture/requests.json" "$lab/full-pitch/requests.json"
  sed -n '/^<script id="moments"/{n;p;}' "$lab/full-pitch/viewer.html" | cmp - "$fixture/moments.json"
fi
mv "$fixture/sightings.json" "$out/results.json"
mv "$fixture/requests.json" "$out/requests.json"
mv "$fixture/moments.json" "$out/moments.json"
echo "Saved $out/results.json, $out/requests.json and $out/moments.json"
