set -eu
rg -n --max-columns 170 --max-columns-preview '(^|[^0-9.])9871[0-9]{3}([^0-9]|$)' research docs tests .agents | head -12
rg -n -g '*.md' -g 'feedback*.json' -g '*plan*.json' -g '*.py' -g '*.mjs' --max-filesize 1500K '98[67][0-9]{4}[-. ]+(987|988)[0-9]{4}' "$BASE" --max-columns 160 --max-columns-preview | head -12
git grep -l -E '"(physics|all|broadcast|ball)"' origin/coordination -- orders | while read -r order; do git show "$order" | head -9 | tr '\n' ' '; printf '\n'; done | tail -8
rg -n 'sphere.*([Cc]ylinder|[Dd]isc)|[Cc]ylinder|rounded.*(boot|sphere)|bootHeight|contactDistance \+ give|separated\(' src/small-match src/physics src/body | head -50
