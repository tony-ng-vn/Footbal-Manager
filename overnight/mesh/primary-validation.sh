set -eu
bash "$M/coord.sh"
python3 "$M/verify-input.py"
python3 "$M/check.py" principal refined
python3 "$M/bracket.py"
python3 "$M/exact.py"
