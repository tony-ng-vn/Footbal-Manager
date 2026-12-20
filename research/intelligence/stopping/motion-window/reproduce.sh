#!/usr/bin/env bash
# Replay without training, using neither a previous cache nor a new reservation.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../../.."
source cloud/env.sh
set -u
lab=research/intelligence/stopping/motion-window
if [[ $# -gt 1 || ( $# -eq 1 && ${1-} != --report ) ]]; then
  echo "Usage: bash $lab/reproduce.sh [--report]" >&2
  exit 2
fi
source_ref=cf6742761e6e89079afed4e284eaadd7efcfd8ad
for ref in "$source_ref" 8667a19e28fb907eed5966f78d9a73d415ee8819; do
  if ! git cat-file -e "$ref^{commit}" 2>/dev/null; then
    echo "Missing study revision $ref. See $lab/README.md for the read-only fetch." >&2
    exit 1
  fi
done
mkdir -p artifacts
copy=$(mktemp -d artifacts/lane-replay.XXXXXXXX)
echo "Saving the study to $copy"
git archive "$source_ref" -- "$lab" research/intelligence/stopping/{last-seen/sight.ts,opening_study.py} \
  research/experiments/{protocol.py,run.py,report.py,report.css} | tar -xf - -C "$copy"
cmp "$lab/results/summary.json" "$copy/$lab/results/summary.json"
cd "$copy"
out=artifacts/stopping/motion-window
if [[ $# -eq 0 ]]; then
  nice -n 10 python3.12 -B -S -m unittest discover -s "$lab"
  nice -n 10 python3.12 -B -S "$lab/study.py" replay
  cmp "$out/summary.json" "$lab/results/summary.json"
else
  echo "Using the published scores. Only the development examples will run."
fi
nice -n 10 python3.12 -B -S "$lab/visual.py" --out report.html
echo "Open $copy/report.html"
