set -eu
sh "$OUT/../with-deps.sh" node --single-threaded node_modules/typescript/bin/tsc --noEmit --pretty false > "$OUT/type-unified.txt" 2>&1 || { head -8 "$OUT/type-unified.txt"; exit 1; }
echo 'no-emit typecheck succeeded'
