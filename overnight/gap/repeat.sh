#!/bin/bash
# Run from the reviewed checkout, without applying a patch to that checkout.
set -euo pipefail
G="$(cd "$(dirname "$0")" && pwd)"
export DIAGNOSTIC="$G"
exec bash "$G/run.sh" repeat bash -ec '
  if test -f "$G/SHA256SUMS"; then
    (cd "$G"; sha256sum --check --quiet SHA256SUMS)
  fi
  (cd "$S"; sha256sum --check "$G/extractor.sha256")
  python3 "$G/package.py" --repeat
'
