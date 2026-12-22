set -eu
bash "$M/localize.sh"
python3 "$M/bracket.py"
