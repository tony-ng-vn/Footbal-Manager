#!/bin/sh
# Reproduction checks: a sample of each experiment's own final games, re-run on this branch.
# Labelled as checks; never pooled with the eval. From the repository root, 4 workers:
#   sh research/rl/evals/eleven/checks.sh
set -e
out=artifacts/rl-evals/evals-eleven/check
X=research/rl/experiments
export RL_WORKERS=${RL_WORKERS:-4}
mkdir -p $out
# 01: the possession side at home in its two full-match transfer games, both arms.
node --no-warnings -e "
const p='research/rl/evals/eleven/specs/', jobs=[];
for (const seed of [170001000, 170001001]) for (const [arm, home] of [['reference','reference-possession.json'],['tuned','01-evolved-plan-possession.json']])
  jobs.push({ key: 'check01:'+arm+':'+seed, condition: 'check01-'+arm, side: 'possession', seed, seconds: 5400, home: p+home, away: p+'reference-pressing.json' });
require('fs').writeFileSync('$out/check01-plan.json', JSON.stringify(jobs))"
for k in 0 1 2 3; do
  nice -n 10 node --no-warnings research/rl/evals/eleven/play.ts run --plan $out/check01-plan.json --shard $k/4 --rows $out/check01/rows-$k.jsonl &
done
wait
# 06: its 11v11 final panel (8 openings against the low block, both orders).
node research/rl/core/cli.ts paired --env 11v11 --seconds 900 --candidate $X/06-learned-gaze/specs/final11.json \
  --baseline $X/06-learned-gaze/specs/hand11.json --opponents $X/06-learned-gaze/specs/low-block11.json \
  --experiment 06-learned-gaze --split final --offset 1000 --count 8 --out $out/check06.json
# 10: the intensity panel of its final (16 openings, both orders).
node research/rl/core/cli.ts paired --env 11v11 --seconds 900 --candidate $X/10-scan-rule/specs/around.json \
  --baseline $X/10-scan-rule/specs/looks.json --opponents $X/10-scan-rule/specs/intensity.json \
  --experiment 06-learned-gaze --split final --offset 10000 --count 16 --out $out/check10.json
# 09: its paired 11v11 final (24 five-minute openings against the unchanged team).
node research/rl/core/cli.ts paired --env 11v11 --candidate $X/09-shot-placement/specs/placed-11v11.json \
  --baseline $X/09-shot-placement/specs/hand-written-11v11.json --opponents $X/09-shot-placement/specs/hand-written-11v11.json \
  --experiment 07-finishing-vs-keeper --split final --offset 300000 --count 24 --seconds 300 --out $out/check09.json
echo checks done
