set -eu
rg -j1 -n --no-heading --max-columns 300 --max-columns-preview '(^|[^0-9])9_?841_?0[0-9]{2}([^0-9]|$)' "$D" research ../*/research/phase1 -g '*.{md,mjs,js,py,sh,ts,json,jsonl}' -g '!**/acceptance/**' -g '!**/node_modules/**' -g '!**/artifacts/**' -g '!**/*guard*.json' >"$A/mentions.txt"
git grep -n 'physics/motion.ts\|/perception/sight.ts\|eleven/decisions.ts\|small-match/turf.ts' HEAD -- '*.ts' '*.mjs' '*.py' | cut -c 1-155 > "$A/consumers.txt"
git ls-files tests | grep -E 'turf|physics|eleven-shape|movement|full-player|possession|small-match|sight|contact|ball'
