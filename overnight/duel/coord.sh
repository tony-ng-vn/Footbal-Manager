#!/bin/bash
set -eu
sha=$(git ls-remote origin refs/heads/coordination | cut -f1)
test -n "$sha"
date -u
echo "$sha"
git cat-file -e "${sha}^{commit}" || git fetch --no-tags --no-write-fetch-head --no-recurse-submodules --no-auto-maintenance --refmap= origin "$sha"
git grep -h '"to"' "$sha" -- orders | grep -E '"(duel|all|broadcast|\*)"' || echo "No duel or broadcast orders."
