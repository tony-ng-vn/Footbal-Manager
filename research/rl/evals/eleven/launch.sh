#!/bin/sh
# Play one phase on N background workers (default 4), resumable. From the repository root:
#   sh research/rl/evals/eleven/launch.sh headline 4
set -e
phase=$1; n=${2:-4}
out=artifacts/rl-evals/evals-eleven
mkdir -p $out/rows $out/logs $out/plans
node --no-warnings research/rl/evals/eleven/jobs.ts $phase > $out/plans/$phase.json
k=0
while [ $k -lt $n ]; do
  nohup caffeinate -i nice -n 10 node --no-warnings research/rl/evals/eleven/play.ts run --plan $out/plans/$phase.json \
    --shard $k/$n --rows $out/rows/$phase-$k-of-$n.jsonl > $out/logs/$phase-$k-of-$n.log 2>&1 &
  echo $! >> $out/logs/pids
  k=$((k + 1))
done
echo "launched $n workers for $phase"
