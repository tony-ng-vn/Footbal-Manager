#!/bin/bash
set -euo pipefail
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git diff --exit-code HEAD -- src tests
"$NODE_BIN" --single-threaded --version
(cd "$PHASE_DIR/reuse/pose" && grep -E '  (stock.json|target-stock.json|target-repeat.json|pose-complete.patch)$' EVIDENCE.sha256 | shasum -a 256 -c -)
(cd "$PHASE_DIR" && shasum -a 256 candidate/episodes.json locomotion/{passage,results}.json locomotion/pace/baseline.json reuse/pose/{HANDOFF,MEASUREMENTS}.md heading/protocol.md)
git --no-pager grep -h '"status": *"done"' 38e33b92d94c68ce96c3c90715a6892daf056bcf -- 'reports/*/tactics/*' | cut -c1-70 || true
