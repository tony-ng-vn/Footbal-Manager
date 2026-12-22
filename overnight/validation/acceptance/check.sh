set -euC
python3 "$K/checkpoints.py" "$X" >"$A/checkpoints.json"
cd "$X/joint"
node --test --test-concurrency=1 tests/motion.test.ts tests/possession.test.ts tests/small-player.test.ts tests/offside.test.ts tests/small-engine.test.ts >"$A/adjacent-retry.log" 2>&1
