set -euo pipefail
test ! -e "$O/frozen.sha256"
python3 -B "$O/append.py" round17.json
shasum -a 256 "$M"/* > "$O/frozen.sha256"
echo "Frozen before challenge"
date -u
shasum -a 256 "$O/candidate/One instruction.html" "$O/candidate/evidence.json" "$O/frozen.sha256"
bash "$O/verify.sh" frozen
