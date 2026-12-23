#!/bin/bash
# Stage 2: the final score, once, then whole minutes, the ladder, 11v11 and the clips.
# One simulation process at a time, each at nice 10. Every step resumes where it stopped.
# Run from the repository root after chain1.sh has frozen specs/final.json:
#   bash research/rl/experiments/04-press-or-cover/chain2.sh
export RL_WORKERS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
E=research/rl/experiments/04-press-or-cover; A=artifacts/rl/04
PY=${PY:-/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python}
SHOW=${SHOWCASE:-/Users/utkarsh/Desktop/github/Footbal-Manager/artifacts/rl-showcase/04-press-or-cover/replays}
ALL="--policy r1=$E/specs/round-1.json --policy r2=$E/specs/round-2.json --policy r3=$E/specs/round-3.json --policy r4=$E/specs/round-4.json"
# The pool already runs its one worker at nice 10. The parent only waits and summarizes.
cli="node --no-warnings research/rl/core/cli.ts"
log() { echo "[$(date +%H:%M:%S)] $*" >> $A/chain.log; }
run() { log "begin: $1"; shift; "$@" >> $A/chain.log 2>&1; local code=$?; log "exit $code"; return $code; }
log "stage 2 start"
[ -s $E/specs/final.json ] || { log "no frozen policy"; exit 1; }
# Spec labels are the scoreboard names in the recordings. Keep them short. The weights are untouched.
node -e '
const fs = require("fs"), E = process.argv[1]
const set = (file, label) => { const p = E + "/specs/" + file; if (!fs.existsSync(p)) return
  const s = JSON.parse(fs.readFileSync(p)); s.label = label; fs.writeFileSync(p, JSON.stringify(s) + "\n") }
for (const k of [1, 2, 3, 4]) set("round-" + k + ".json", "Round " + k)
set("final.json", "Learned press"); set("cover.json", "Always cover"); set("baseline.json", "Hand-written")
' $E >> $A/chain.log 2>&1

run "final, usual" nice -n 10 node $E/windows.ts --panel usual --split final --offset 0 --count 800 --policy final=$E/specs/final.json $ALL --out $A/final-usual.jsonl || exit 1
run "final, unfamiliar" nice -n 10 node $E/windows.ts --panel heldout --split final --offset 1000 --count 400 --policy final=$E/specs/final.json $ALL --out $A/final-heldout.jsonl || exit 1

run "whole minutes" $cli paired --candidate $E/specs/final.json --baseline $E/specs/baseline.json --opponents heldout \
  --experiment 04-press-or-cover --split final --offset 2000 --count 32 --head-to-head --out $A/whole-minute.json

# The ladder marks the frozen round. Every round meets the hand-written team and the always-cover control on the same
# 32 selection openings. The control is a fixed opponent, not a training step, so it is not drawn on the learner's curve.
node -e '
const fs = require("fs"), E = process.argv[1]
const chosen = Number(JSON.parse(fs.readFileSync(E + "/logs/selection.json")).chosen.slice(1))
const labels = { 1: "Round 1: window labels, cover one second", 2: "Round 2: window labels, cover five seconds",
  3: "Round 3: every eligible decision", 4: "Round 4: re-collected under round 3" }
const entries = [{ id: "baseline", label: "Hand-written chase", kind: "baseline", step: 0, spec: "specs/baseline.json" },
  { id: "cover", label: "Always cover (control)", kind: "opponent", step: 0, spec: "specs/cover.json" }]
for (const k of [1, 2, 3, 4]) entries.push({ id: "round-" + k, label: labels[k] + (k === chosen ? " (frozen)" : ""),
  kind: k === chosen ? "final" : "checkpoint", step: k, spec: "specs/round-" + k + ".json" })
fs.writeFileSync(E + "/ladder.config.json", JSON.stringify({ experiment: "04-press-or-cover",
  title: "Press or cover: checkpoints against the hand-written chase", env: "3v3", xLabel: "Training round", mode: "anchored", seconds: 60,
  seeds: { experiment: "04-press-or-cover", split: "selection", count: 32, offset: 1000 }, entries }, null, 1) + "\n")
const final = JSON.parse(fs.readFileSync(E + "/specs/final.json"))
fs.writeFileSync(E + "/specs/final-11v11.json", JSON.stringify({ label: "Learned press", plan: "possession", modules: final.modules }) + "\n")
fs.writeFileSync(E + "/specs/baseline-11v11.json", JSON.stringify({ label: "Hand-written", plan: "possession" }) + "\n")
' $E >> $A/chain.log 2>&1
run "ladder" $cli ladder --config $E/ladder.config.json --out $E/ladder.json

run "11v11 openings" $cli paired --env 11v11 --candidate $E/specs/final-11v11.json --baseline $E/specs/baseline-11v11.json --opponents heldout \
  --experiment 04-press-or-cover --split final --offset 3000 --count 4 --seconds 300 --out $A/transfer-11v11.json

run "clips" nice -n 10 node $E/clips.ts --count 80 --policy $E/specs/final.json --out $A/candidates.jsonl --media $E/media.json
run "record" nice -n 10 $cli record --media $E/media.json --out $SHOW
run "results" $PY $E/report.py $A
log "STAGE 2 DONE"
