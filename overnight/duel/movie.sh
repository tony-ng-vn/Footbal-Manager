set -euo pipefail
tmp=$(mktemp -d "$D/decoder.XXXXXXXX")
trap 'rm -f "$tmp/check"; rmdir "$tmp"' EXIT
/Library/Developer/CommandLineTools/usr/bin/clang -isysroot /Library/Developer/CommandLineTools/SDKs/MacOSX.sdk -fobjc-arc -fblocks -fno-modules -Wno-deprecated-declarations "$D/movie-check.m" -framework AVFoundation -framework Foundation -framework CoreMedia -framework VideoToolbox -framework CoreVideo -framework CoreGraphics -framework ImageIO -o "$tmp/check"
"$tmp/check" "$D/First touch.mp4" "$D/evidence/film" > "$D/evidence/movie-check.json"
cat "$D/evidence/movie-check.json"
