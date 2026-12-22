#!/bin/bash
set -euo pipefail
sha=$(git ls-remote --exit-code origin refs/heads/coordination | cut -f1)
echo "$sha"
git cat-file -e "$sha^{commit}"
git --no-pager grep -n -E '"(heading|all|\*)"' "$sha" -- orders || test $? = 1
git --no-pager show "$sha:orders/20261220-direction.json"
git --no-pager grep -l '"tactics"' "$sha" -- orders || test $? = 1
