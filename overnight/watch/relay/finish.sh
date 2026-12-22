#!/bin/bash
set -euo pipefail
tmp=$(mktemp -d "$R/audit.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git diff --quiet HEAD -- src public assets package.json package-lock.json
git apply --check --reverse --whitespace=error-all "$R/relay.patch"
git apply --check --reverse --whitespace=error-all "$R/relay-after-watch.patch"
(cd "$W" && shasum -a 256 -c SHA256SUMS > "$tmp/watch")
(
  cd "$R"
  # The running ledger changes after every invocation, including this one.
  for f in *; do
    if test "$f" = SHA256SUMS || test "$f" = cpu.jsonl || ! test -f "$f"; then continue; fi
    shasum -a 256 "$f"
  done > "$tmp/SHA256SUMS"
  if test -f SHA256SUMS; then cmp "$tmp/SHA256SUMS" SHA256SUMS; else mv "$tmp/SHA256SUMS" SHA256SUMS; fi
  shasum -a 256 -c SHA256SUMS > "$tmp/result"
  wc -l "$tmp/result"
)
python3 -B "$R/audit.py" | cmp - "$R/consistency.json"
echo 'Artifact hashes, timing, sources, receipt links, run limits and still identities matched.'
git status --short -uno
