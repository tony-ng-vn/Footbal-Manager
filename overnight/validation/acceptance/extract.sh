set -euC
test ! -e "$A/extract.path"
test -z "$(git status --porcelain -- src tests)"
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
mkdir -p "$R/artifacts/phase1-validation"
X=$(mktemp -d "$R/artifacts/phase1-validation/acceptance.XXXXXXXX")/inputs
echo "$X" > "$A/extract.path"
python3 "$K/prepare.py" "$D/Joint.patch" "$D/receipts/joint-freeze.json" "$X" > "$A/extract.json"
cmp "$X/stock/src/eleven/decisions.ts" src/eleven/decisions.ts
cp "$X/stock.json" "$A/stock.json"
cp "$X/joint.json" "$A/joint.json"
shasum -a 256 "$D/receipts/full-joint.json" "$D/receipts/joint-package.py"
