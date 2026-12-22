set -eu
remote=$(git ls-remote origin refs/heads/coordination | cut -f1)
localref=$(git rev-parse refs/remotes/origin/coordination)
printf 'Read-only remote %s\nLocal coordination %s\n' "$remote" "$localref"
test "$remote" = "$localref"
git ls-tree --name-only "$localref:orders" | grep -Ei 'skinned|stride-study|two-foot|stance|all[.]|broadcast' || printf 'No dedicated role order or broadcast by file name.\n'
git status --short --untracked-files=normal -- . ':!.entire' ':!node_modules'
git diff --cached --stat
git diff --check -- src/body/animation.ts src/body/controller.ts
