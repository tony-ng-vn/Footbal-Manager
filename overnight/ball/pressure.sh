#!/bin/sh
set -eu
export REPO="$PWD"
OUT=$(cd "$(dirname "$0")" && pwd -P)
for run in stock candidate; do
  mkdir -p "$OUT/pressure/$run"
  for trial in rolling moving; do
    echo "$run $trial"
    (cd "$OUT/pressure/$run"
      if test "$run" = stock; then
        node --single-threaded --import "$OUT/stock.mjs" "$REPO/research/contact/receipt.mjs" "$trial" control --finish
      else
        node --single-threaded "$REPO/research/contact/receipt.mjs" "$trial" control --finish
      fi)
  done
done
