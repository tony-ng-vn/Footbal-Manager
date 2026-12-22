set -euC
bash -n "$C/candidate.sh"
bash -n "$C/score.sh"
P="$C/scorer/research/phase1/validation"
K="$P/causal-cover"
export P K
node "$K/cover.ts" controls > "$C/verified/controls.json"
C="$C/verified" node "$C/stress.mjs" > "$C/verified/stress.json"
node "$C/verify-results.mjs" > "$C/verified/readout.json" 2> "$C/verified/readout.log"
(cd "$C" && shasum -a 256 -c plans.sha256)
(cd "$C/frozen" && shasum -a 256 -c "$C/freeze.sha256")
