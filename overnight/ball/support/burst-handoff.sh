set -eu
node --single-threaded "$OUT/fixtures.mjs"
python3 "$OUT/ledger.py"
