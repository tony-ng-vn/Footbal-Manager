set -eu
case "$1" in compact|advanced) ;; *) exit 2 ;; esac
set -C
shasum -a 256 -c "$C/freeze.sha256" >/dev/null
(cd "$C" && shasum -a 256 -c plans.sha256 >/dev/null)
if [ "$2" = "free" ]; then
  node "$K/cover.ts" free "$1" > "$C/$1-free.json"
elif [ "$2" = "study" ]; then
  node "$K/cover.ts" "$1" > "$C/$1.json"
else
  exit 2
fi
