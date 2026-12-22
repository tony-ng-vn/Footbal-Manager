set -eu
bash "$M/coord.sh"
python3 "$M/check.py" principal refined
python3 "$M/freeze.py"
python3 "$M/freeze.py" check
