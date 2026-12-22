#!/bin/bash
set -eu
W=$(cd "$(dirname "$0")" && pwd)
bash "$W/run.sh" movie-compile /Library/Developer/CommandLineTools/usr/bin/clang -isysroot /Library/Developer/CommandLineTools/SDKs/MacOSX.sdk -fobjc-arc -fblocks -fno-modules -Wno-deprecated-declarations "$W/movie-check.m" -framework AVFoundation -framework Foundation -framework CoreMedia -framework VideoToolbox -framework CoreVideo -framework CoreGraphics -framework ImageIO -o "$W/movie-check"
bash "$W/run.sh" movie-decode "$W/movie-check" "$W/Player Lab - Baseline.mp4" "$W" > "$W/movie-check.json"
cat "$W/movie-check.json"
