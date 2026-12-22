set -euo pipefail
dest="$O/Two-foot lab.html"
new="$O/Next.html"
node "$L/pack.mjs" "$F/traces.json.gz" "$new"
mv "$new" "$dest"
bash "$O/check-pack.sh"
