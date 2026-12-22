set -eu
shasum -a 256 -c "$PRE/freeze.sha256" > "$OUT/prior-verified.txt"
git diff --check
git diff --binary fa0d8af -- src/small-match/ankle.ts src/small-match/rules/contact.ts > "$OUT/inherited/flat.diff"
git apply --reverse --check "$PRE/ball.patch"
git show fa0d8af:src/small-match/rules/contact.ts | cmp - "$PRE/versions/stock/contact.ts"
git show fa0d8af:src/small-match/ankle.ts | cmp - "$PRE/versions/stock/ankle.ts"
git grep -l -E '9871[0-9]{3}' HEAD -- research docs tests .agents | head -20
rg --files-with-matches -g '*.md' -g 'feedback*.json' -g '*plan*.json' -g '*protocol*.json' -g '*.py' -g '*.mjs' --max-filesize 1500K '(^|[^0-9])9871[0-9]{3}([^0-9]|$)' "$BASE" | head -20
git grep -i -l -E 'physics|broadcast|"all"|"ball"' origin/coordination -- orders | tail -12
node --version
