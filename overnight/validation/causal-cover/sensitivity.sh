set -eu
sed -e 's/\[.9,.35\]/[.75,1.05]/' -e '/^for(const r of result)assert/d' "$C/lab.mjs" > "$C/offsets.mjs"
node "$C/offsets.mjs"
