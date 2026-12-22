set -eu
cp "$F/traces.json.gz" public/motion/actions.bin "$O/evidence/skin.json" "$P/held-out.jsonl.gz" "$P/held-out-poses.json" "$S/inputs/"
(cd "$S/inputs"; shasum -a 256 actions.bin traces.json.gz skin.json held-out.jsonl.gz held-out-poses.json > SHA256SUMS; cat SHA256SUMS)
shasum -a 256 -c "$S/freeze.sha256"
