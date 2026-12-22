set -euo pipefail
tmp=$(mktemp -d "$O/decoder.XXXXXXXX")
trap 'rm -f "$tmp/check"; rmdir "$tmp"' EXIT
/Library/Developer/CommandLineTools/usr/bin/clang -isysroot /Library/Developer/CommandLineTools/SDKs/MacOSX.sdk -fobjc-arc -fblocks -fno-modules -Wno-deprecated-declarations "$O/movie-check.m" -framework AVFoundation -framework Foundation -framework CoreMedia -framework VideoToolbox -framework CoreVideo -framework CoreGraphics -framework ImageIO -o "$tmp/check"
"$tmp/check" "$O/Two-foot lab.mp4" "$O" > "$O/movie-check.json"
cat "$O/movie-check.json"
