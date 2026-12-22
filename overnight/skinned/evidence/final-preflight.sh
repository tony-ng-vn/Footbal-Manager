set -euo pipefail
export FEET="$F"
node --single-threaded --test --test-isolation=none --test-concurrency=1 "$L"/*.test.mjs
node --single-threaded --check "$L/capture.mjs"
node --single-threaded "$O/film-plan.mjs" > "$O/film-plan-updated.log"
sed -n "2,6p" "$O/film-plan.log" | cmp - "$O/film-plan-updated.log"
echo 'All film projections unchanged.'
bash "$O/repack.sh"
