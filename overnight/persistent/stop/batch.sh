#!/bin/bash
# Start with $O/run job bash $O/batch.sh job from the reviewed repository root.
set -eu
export ARM=candidate
execute() {
  local script="$1"
  shift
  node --single-threaded --import "$O/mount.mjs" "$O/$script.mjs" "$@"
}
case "$1" in
  local)
    execute probe final one two-ideal two record
    execute geometry
    execute stop-path
    execute bridge
    ;;
  direct)
    ARM=solver-only execute direct blind
    ;;
  analytic)
    execute ideal
    LAB_E=.315 execute ideal
    LAB_E=1 execute ideal
    python3 -B "$O/limit.py"
    ;;
  development)
    execute validate dev fixed external
    ;;
  holdout)
    ARM=verified execute validate fresh
    execute validate fresh
    ;;
  motor)
    ARM=verified execute motor
    execute motor
    ;;
  match)
    execute live stock r9 9887900 9887901
    ;;
  timing)
    ARM=verified execute cost
    execute cost
    ;;
  checks)
    bash "$O/regression.sh" candidate > "$O/regression.log" 2>&1
    tail -8 "$O/regression.log"
    ;;
  *) exit 2 ;;
esac
