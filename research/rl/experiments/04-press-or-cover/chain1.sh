#!/bin/bash
# Stage 1: decision data, two more training rounds, selection, freeze, validation.
# One simulation process at a time, each at nice 10. Every step resumes where it stopped.
# Run from the repository root: bash research/rl/experiments/04-press-or-cover/chain1.sh
export RL_WORKERS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
E=research/rl/experiments/04-press-or-cover; A=artifacts/rl/04
PY=${PY:-/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python}
ALL="--policy r1=$E/specs/round-1.json --policy r2=$E/specs/round-2.json --policy r3=$E/specs/round-3.json --policy r4=$E/specs/round-4.json"
log() { echo "[$(date +%H:%M:%S)] $*" >> $A/chain.log; }
run() { log "begin: $1"; shift; "$@" >> $A/chain.log 2>&1; local code=$?; log "exit $code"; return $code; }
log "stage 1 start"
# Tooling checks on development data, so a broken script stops the chain early.
run "check freeze.py" $PY $E/freeze.py $A/oracle-usual.jsonl --arms cover --dry || exit 1
run "check clips.ts" nice -n 10 node $E/clips.ts --count 2 --offset 500 --out $A/clips-check.jsonl || exit 1
run "decision data, hand-written source" nice -n 10 node $E/states.ts --split train --offset 2000 --count 300 --hold 20,60 --out $A/states-r0.jsonl || exit 1
[ -s $E/specs/round-3.json ] || run "train round 3" $PY $E/train.py --data $A/states-r0.jsonl --hold 20 --hidden 16 --epochs 20 --out $E/specs/round-3.json --label "Round 3" || exit 1
run "decision data, round-3 source" nice -n 10 node $E/states.ts --split train --offset 3000 --count 250 --hold 20 --policy $E/specs/round-3.json --out $A/states-r1.jsonl || exit 1
[ -s $E/specs/round-4.json ] || run "train round 4" $PY $E/train.py --data $A/states-r0.jsonl $A/states-r1.jsonl --hold 20 --hidden 16 --epochs 20 --out $E/specs/round-4.json --label "Round 4" || exit 1
run "selection windows" nice -n 10 node $E/windows.ts --panel usual --split selection --offset 0 --count 400 $ALL --out $A/selection.jsonl || exit 1
[ -s $E/specs/final.json ] || run "freeze" $PY $E/freeze.py $A/selection.jsonl --arms r1,r2,r3,r4 || exit 1
run "validation, usual" nice -n 10 node $E/windows.ts --panel usual --split validation --offset 0 --count 300 --policy final=$E/specs/final.json $ALL --out $A/validation-usual.jsonl || exit 1
run "validation, unfamiliar" nice -n 10 node $E/windows.ts --panel heldout --split validation --offset 1000 --count 150 --policy final=$E/specs/final.json $ALL --out $A/validation-heldout.jsonl || exit 1
log "STAGE 1 DONE"
