#!/bin/bash
set -euo pipefail
sha=$(git ls-remote origin refs/heads/coordination | cut -f1)
test -n "$sha"
git cat-file -e "${sha}^{commit}"
echo "$(date -u) $sha"
git grep -h '"to"' "$sha" -- orders | grep -E '"(live|all|broadcast|\*)"' || echo "No live or broadcast orders."
