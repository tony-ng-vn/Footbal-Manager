set -eu
python3 "$M/freeze.py" check
python3 "$M/verify-input.py"
python3 "$M/package.py" --verify
python3 "$T/test_proof.py"
python3 "$M/test-proof.py"
python3 "$M/bracket.py"
python3 "$M/exact.py"
for file in "$M"/*.sh; do bash -n "$file"; done
git status --short --branch -unormal
git diff --check
git diff --cached --check
