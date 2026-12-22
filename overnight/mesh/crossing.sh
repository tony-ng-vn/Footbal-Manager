set -eu
node --single-threaded "$M/crossing.mjs"
python3 "$M/exact.py"
