set -eu
if [ ! -e "$M/base-diagnostic.json" ]; then
  bash "$M/diagnostic.sh" base
fi
python3 "$M/final-check.py"
