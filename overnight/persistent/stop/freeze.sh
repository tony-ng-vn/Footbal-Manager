#!/bin/bash
set -eu
# Confirm the intended exports and sealed comparison scripts before the first fresh start.
for src in "$O"/*.mjs; do
  case "$(basename "$src")" in
    validate.mjs|motor.mjs|live.mjs|probe.mjs|direct.mjs|split.mjs|geometry.mjs) node --single-threaded --check "$src" ;;
  esac
done
python3 -B "$O/package.py"
python3 -B "$O/portable.py" > "$O/portable.log" 2>&1
grep -E 'tests |pass |fail |^solver |^full ' "$O/portable.log"
