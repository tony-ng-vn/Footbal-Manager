set -eu
node --single-threaded "$T/run.mjs" "$M/refined.json" focus 4 0 fine-ball
python3 "$T/proof.py" "$M/refined.json" > "$M/refined-proof.json"
cat "$M/refined-proof.json"
