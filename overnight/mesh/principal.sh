set -eu
node --single-threaded "$T/run.mjs" "$M/principal.json" focus
python3 "$T/proof.py" "$M/principal.json" > "$M/principal-proof.json"
cat "$M/principal-proof.json"
