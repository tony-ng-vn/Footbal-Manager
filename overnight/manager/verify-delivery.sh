#!/bin/bash
# Invoke under run.sh from the assigned repository. The saved evidence stays read-only.
set -euo pipefail
: "${O:?Use the supplied run.sh guard}" "${M:?}" "${R:?}"
tmp=$(mktemp -d "$O/recheck.XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
case "$1" in
  offline)
    node --single-threaded "$O/self-check.mjs" "$O" > "$tmp/self-check.json"
    cmp "$O/self-check.json" "$tmp/self-check.json"
    python3 -B "$O/integrity.py" > "$tmp/integrity.json"
    cmp "$O/checks/integrity.json" "$tmp/integrity.json"
    echo "Reproduced the isolated page, all timed controls, 438 views and edit rejections."
    ;;
  capture)
    shasum -a 256 -c "$O/delivery.sha256" >/dev/null
    python3 -B "$O/format-check.py"
    python3 -B "$O/package.py" --check
    node --single-threaded "$M/generate.mjs" "$O" --check
    node --single-threaded --test --test-concurrency=1 --test-reporter=tap tests/eleven-shape.test.ts tests/full-player.test.ts tests/turf.test.ts > "$tmp/tests.tap"
    tail -9 "$tmp/tests.tap"
    ;;
  receipts)
    for mode in pilot alternate withheld; do
      node --single-threaded "$M/check.mjs" "$R" "$mode" "$tmp/$mode.json"
      cmp "$O/checks/$mode.json" "$tmp/$mode.json"
      echo "Matched $mode."
    done
    node --single-threaded "$O/late.mjs" > "$tmp/late.json"
    cmp "$O/checks/late.json" "$tmp/late.json"
    node --single-threaded "$O/corroborate.mjs" > "$tmp/corroboration.json"
    cmp "$O/checks/corroboration.json" "$tmp/corroboration.json"
    echo "Matched both late decisions and independent touch records."
    ;;
  *) echo "Choose offline, capture or receipts." >&2; exit 2 ;;
esac
