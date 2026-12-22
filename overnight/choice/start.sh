set -eu
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git diff --quiet
git diff --cached --quiet
echo "2229b05eca02ff3f4fadda3f88d706d28cdd19dec66a41ce63cac52c6974b224  $C/candidate.patch" | shasum -a 256 -c -
echo "8bfa612cb3eec8f984367145488be41fa68075456084bcce1f3ca55228c3565b  $M/One instruction.html" | shasum -a 256 -c -
shasum -a 256 "$C/candidate.patch" "$M/One instruction.html" "$M/checks/pilot.json" "$R/touch-branches-pilot.json" "$R/crossover-notes.md" "$C/episodes.json" > "$O/inputs.sha256"
git apply --check --whitespace=error-all "$C/candidate.patch"
git apply --whitespace=error-all "$C/candidate.patch"
git apply -R --check "$C/candidate.patch"
node -v
git status -sb
mkdir -p "$L" "$O/checks"
git ls-remote --exit-code origin refs/heads/coordination | tee "$O/checks/coordination.txt"
git rev-parse origin/coordination
