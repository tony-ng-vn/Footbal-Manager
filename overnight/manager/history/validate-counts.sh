set -euo pipefail
python3 -B "$O/append.py" round22.json
cp "$O/checks/integrity.json" "$O/checks/integrity-includes-self.json"
python3 -B "$O/integrity.py" > "$O/checks/integrity.json"
grep -A4 '"otherPlayers"' "$O/checks/integrity.json"
shasum -a 256 -c "$O/delivery.sha256" >/dev/null
git diff --check HEAD
echo "Coordination (remote then local)"
git ls-remote origin refs/heads/coordination
git rev-parse refs/remotes/origin/coordination
git grep -ilE 'manager|one instruction|phase 1' refs/remotes/origin/coordination -- orders | head -10 || test "$?" -eq 1
git status -uno --short --branch
