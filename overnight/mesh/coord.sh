set -eu -o pipefail
head=$(git ls-remote --exit-code origin refs/heads/coordination | cut -f1)
echo "$head"
git cat-file -e "$head^{commit}"
git ls-tree --name-only "$head":orders | wc -l
git grep --threads=1 -n -E '"(mesh|all|broadcast)"' "$head" -- orders || test $? -eq 1
git show "$head:orders/20261220-direction.json"
