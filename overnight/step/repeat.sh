#!/bin/bash
# Run a single admitted check from the reviewed project root.
set -euo pipefail
S="$(cd "$(dirname "$0")" && pwd)"
D="$S/source/research/phase1/step"
item="${1:-verify}"
n=(env "L=$D" node --single-threaded --import "$S/observe-loader.mjs")
case "$item" in
  tests) args=("${n[@]}" --test --test-concurrency=1 --test-isolation=none --test-reporter=tap "$D/step.test.mjs") ;;
  focal|short|approach|home|away) args=("${n[@]}" "$D/panel.mjs" "$item" --check) ;;
  sight-focal|sight-approach) args=("${n[@]}" "$D/sight.mjs" "${item#sight-}" --check) ;;
  stance-focal|stance-home|stance-away) args=("${n[@]}" "$S/stance.mjs" "${item#stance-}" --check) ;;
  arm-crossing) args=("${n[@]}" "$D/mesh.mjs" --check) ;;
  release-pair) args=("${n[@]}" "$S/release.mjs" --check) ;;
  audit-focal) args=("${n[@]}" "$D/audit.mjs" focal --check) ;;
  corrections) args=("${n[@]}" "$D/corrections.mjs" --check) ;;
  refinement) args=("${n[@]}" "$D/refine.mjs" --check) ;;
  patch) args=(python3 "$S/package.py" --check) ;;
  route) args=(python3 "$S/route.py" --check) ;;
  verify) args=(python3 "$S/verify.py" --check) ;;
  *) echo "Unknown saved check $item" >&2; exit 64 ;;
esac
exec bash "$S/run.sh" "repeat-$item" "${args[@]}"
