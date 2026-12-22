#!/bin/bash
# Within a single approved admission. Supply an empty folder for selected stills.
set -euo pipefail
src=$(cd "$(dirname "$0")" && pwd)
dest=$1
shift
tmp=$(mktemp -d "$dest/decode.XXXXXX")
trap 'rm -f "$tmp/verify"; rmdir "$tmp"' EXIT
/Library/Developer/CommandLineTools/usr/bin/clang -isysroot /Library/Developer/CommandLineTools/SDKs/MacOSX.sdk -fobjc-arc -fblocks -fno-modules -Wno-deprecated-declarations "$src/decode.m" -framework AVFoundation -framework Foundation -framework CoreMedia -framework VideoToolbox -framework CoreVideo -framework CoreGraphics -framework ImageIO -o "$tmp/verify"
"$tmp/verify" "$dest/Player Lab.mp4" "$dest/time-map.json" "$@"
