set -eu
export NO_COLOR=1
for model in stock height r9; do
  if MODEL=$model node --single-threaded --import "$OUT/use.mjs" --test --test-concurrency=1 tests/boot-height.test.ts tests/boot-top.test.ts > "$OUT/red-$model.txt"; then echo unexpected-pass; exit 1; fi
  printf '%s\n' "$model"
  head -8 "$OUT/red-$model.txt"
done
