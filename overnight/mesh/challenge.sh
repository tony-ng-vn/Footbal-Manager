set -eu
case "$1" in plans|base|negative|pressure) arm="$1" ;; *) exit 2 ;; esac
python3 "$M/freeze.py" check
node --single-threaded "$T/run.mjs" "$M/$arm.json" "$arm"
python3 "$T/proof.py" "$M/$arm.json" > "$M/$arm-proof.json"
cat "$M/$arm-proof.json"
python3 "$M/check.py" "$arm"
