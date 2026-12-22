set -euC
case "$1" in
 red|joint)
    cd "$X/$1"
    node --test --test-concurrency=1 tests/turf.test.ts tests/full-player.test.ts tests/eleven-shape.test.ts >"$A/$1-tests.log" 2>&1 ;;
 broader)
    cd "$X/joint"
    node --test --test-concurrency=1 tests/motion.test.ts tests/possession.test.ts tests/small-player.test.ts tests/offside.test.ts tests/small-engine.test.ts >"$A/adjacent-tests.log" 2>&1 ;;
 *) exit 2 ;;
esac
