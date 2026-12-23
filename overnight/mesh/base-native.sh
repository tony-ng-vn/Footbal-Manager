set -eu
python3 "$M/freeze.py" check
node --single-threaded "$T/run.mjs" "$M/base-native.json" base pose "$M/base.json" 0.092529296875
python3 "$T/proof.py" "$M/base-native.json" > "$M/base-native-proof.json"
cat "$M/base-native-proof.json"
