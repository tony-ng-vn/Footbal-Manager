#!/usr/bin/env bash
# Rebuild the published decisions without touching the ledger or an earlier cache.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../../.."
source cloud/env.sh
set -u
lab=research/intelligence/stopping/last-seen
ref=ef286606b8a45c38b363a1aab0582aaa114668cd
if ! git cat-file -e "$ref^{commit}" 2>/dev/null; then
  echo "Missing study revision $ref. See $lab/README.md for the read-only fetch." >&2
  exit 1
fi
mkdir -p artifacts
work=$(mktemp -d artifacts/last-seen.XXXXXXXX)
echo "Saving the independent replay to $work"
git archive "$ref" -- package.json src "$lab" research/intelligence/stopping/opening_study.py \
  research/small-match/{release,evaluation} research/experiments/{protocol.py,run.py,report.py,report.css} \
  | tar -xf - -C "$work"
cp "$lab"/{timing.py,test_timing.py,plays.ts,visual.py,view.css,view.js} "$work/$lab/"
cp "$lab"/results/{summary,timing}.json "$work/$lab/results/"
cd "$work"
out=artifacts/stopping/last-seen
nice -n 10 node --single-threaded --test --test-concurrency=1 "$lab"/*.test.ts
nice -n 10 python3.12 -B -S -m unittest discover -s "$lab"
nice -n 10 python3.12 -B -S "$lab/runner.py" replay
nice -n 10 python3.12 -B -S "$lab/timing.py"
cmp "$out/summary.json" "$lab/results/summary.json"
cmp "$out/timing.json" "$lab/results/timing.json"
nice -n 10 python3.12 -B -S "$lab/visual.py" --plays "$out/plays.json" --out report.html
echo "Open $work/report.html"
