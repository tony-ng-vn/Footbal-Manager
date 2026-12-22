set -euo pipefail
if [ -f "$O/round21.json" ]; then python3 -B "$O/append.py" round21.json; fi
shasum -a 256 -c "$O/delivery.sha256" >/dev/null
python3 -B "$O/format-check.py"
python3 -B "$O/package.py" --check
node --single-threaded "$M/generate.mjs" "$O" --check
python3 -B "$O/integrity.py" > "$O/checks/integrity.json"
echo "An isolated copy matched. A changed page and an incorrect actor were rejected."
node --single-threaded --test --test-concurrency=1 --test-reporter=tap tests/eleven-shape.test.ts tests/full-player.test.ts tests/turf.test.ts > "$O/checks/tests.tap"
tail -9 "$O/checks/tests.tap"
