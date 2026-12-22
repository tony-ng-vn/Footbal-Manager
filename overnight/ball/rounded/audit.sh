set -eu
python3 "$OUT/materialize.py" verify
python3 "$OUT/freeze.py" verify
python3 "$OUT/verify.py"
node --single-threaded "$OUT/public-check.mjs"
python3 "$OUT/report-check.py"
git status --short
