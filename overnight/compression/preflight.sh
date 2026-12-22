set -eu
date -u
git rev-parse HEAD
node --version
git worktree list | grep -i 'compress\|two-boots' || :
echo "Study matches"
rg -n -g '*.md' -g '*.json' -g '*.ts' -g '*.mjs' -g '*.py' -g '!*-lock.json' --max-columns 200 --max-filesize 1M '(^|[^0-9])9_?866_?[0-9]{3}([^0-9]|$)' research src tests docs "$(git rev-parse --git-common-dir)/football-research/holdouts.json" "$D"/*.md "$D"/*/HANDOFF.md "$D"/*/feedback.json || :
cat "$(git rev-parse --git-common-dir)/football-research/holdouts.json" | head -c 3000
echo "Coordination"
sha=$(git ls-remote origin refs/heads/coordination | cut -f1)
echo "$sha"
git grep -lE '"(all|physics|compression)"' "$sha" -- orders || :
