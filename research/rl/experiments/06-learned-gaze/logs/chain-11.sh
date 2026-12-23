#!/bin/bash
# Second worker, 11v11 checks only: after the rule check, move the round 1 policy to the full pitch unchanged.
cd "/Users/utkarsh/Desktop/github/Footbal-Manager/.claude/worktrees/agent-a2535629ad372a7f4"
export RL_WORKERS=1
while pgrep -f "candidate research/rl/experiments/06-learned-gaze/specs/rule-both11.json" > /dev/null; do sleep 5; done
while [ ! -f artifacts/rl/06-learned-gaze/r1/iter-024.json ]; do sleep 5; done
python3 - <<PYEOF
import json
net = json.load(open('artifacts/rl/06-learned-gaze/r1/iter-024.json'))
json.dump({"label": "r1-024", "plan": "possession", "modules": [{"hook": "attention", "module": "research/rl/experiments/06-learned-gaze/gaze.ts", "params": {"net": net}}]},
          open('research/rl/experiments/06-learned-gaze/specs/r1-024-11.json', 'w'))
PYEOF
node research/rl/core/cli.ts paired --env 11v11 --seconds 300 --candidate research/rl/experiments/06-learned-gaze/specs/r1-024-11.json --baseline research/rl/experiments/06-learned-gaze/specs/hand11.json --opponents research/rl/experiments/06-learned-gaze/specs/intensity11.json,research/rl/experiments/06-learned-gaze/specs/low-block11.json --experiment 06-learned-gaze --split train --offset 41000000 --count 12 --out research/rl/experiments/06-learned-gaze/results/dev-11v11-r1.json
