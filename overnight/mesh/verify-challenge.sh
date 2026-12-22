set -eu
bash "$M/challenge.sh" "$1"
python3 "$M/independent.py" "$1"
