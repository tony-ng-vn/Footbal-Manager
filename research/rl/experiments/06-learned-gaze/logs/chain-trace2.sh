#!/bin/bash
# Main worker: what the candidate checkpoints look at, on the same development openings as the round 1 traces.
cd "/Users/utkarsh/Desktop/github/Footbal-Manager/.claude/worktrees/agent-a2535629ad372a7f4"
export RL_WORKERS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/diag.py r1-016=specs/r1-016.json r1-012=specs/r1-012.json r2-004=specs/r2-004.json r2-016=specs/r2-016.json r2-024=specs/r2-024.json fixedLeft=specs/fixed-left.json --count 16 --out results/trace-3v3-candidates.json
