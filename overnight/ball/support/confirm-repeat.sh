set -eu
for f in "$OUT"/fresh-*.json; do
  g="$OUT/again-${f##*/fresh-}"
  cmp "$f" "$g"
  printf '%s identical\n' "${f##*/}"
done
node --single-threaded "$OUT/evaluate.mjs" again-dev chosen
for f in chosen-dev.json chosen-dev-r9-chosen.json chosen-dev-stock-chosen.json chosen-dev-free-chosen-83167.json chosen-dev-free-chosen-2201.json; do
  cmp "$OUT/$f" "$OUT/again-dev${f#chosen-dev}"
  printf '%s identical\n' "$f"
done
