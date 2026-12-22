set -eu
bash "$M/coord.sh"
python3 "$M/freeze.py" check
python3 "$M/verify-input.py"
python3 "$M/validate.py" plans base negative pressure
python3 "$M/final-check.py"
for file in "$M"/*.sh; do bash -n "$file"; done
git status --short --branch -unormal
git diff --check
git diff --cached --check
