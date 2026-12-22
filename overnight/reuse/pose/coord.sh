#!/bin/bash
set -euo pipefail
revision=$(git ls-remote --exit-code origin refs/heads/coordination | cut -f1)
echo "$(date -u '+%FT%TZ') $revision"
git cat-file -e "$revision^{commit}"
git --no-pager grep -n -E '"(reuse|pose|all|\*)"' "$revision" -- orders || test $? = 1
git --no-pager show "$revision:orders/20261220-direction.json"
