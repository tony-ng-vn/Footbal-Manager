#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
source ./env.sh
mkdir -p "$XDG_CACHE_HOME"
for tool in node npm python3 uv blender ffmpeg magick g++ make "$GAME_CHROMIUM"; do
  command -v "$tool" >/dev/null || { echo "Missing base image tool: $tool" >&2; exit 1; }
done
python3 -c 'import PIL, numpy'
if ! test -x .tools/usr/bin/sox; then
  # SHA256 from the signed Debian trixie amd64 Packages index.
  curl -fsSL --retry 2 'https://deb.debian.org/debian/pool/main/s/sox/sox_14.4.2+git20190427-5+b3_amd64.deb' -o .tools/sox.deb
  echo '918cef8e8675b2de562af0266b2dab1b9c4609c24590bcdfe8e39ce7e8e8aacb  .tools/sox.deb' | sha256sum -c -
  dpkg-deb -x .tools/sox.deb .tools
fi
if ! test -d .tools/cmake-4.5.1.dist-info || ! test -x .tools/cmake/data/bin/cmake; then
  uv pip install --target .tools cmake==4.5.1
fi
sox --version
cmake --version
npm ci --prefer-offline --no-audit --no-fund
sha256sum package.json package-lock.json >node_modules/.game-lock
node -p 'process.version' >node_modules/.game-node

# Install the viewer with its own lockfile, independent of the tool package.
cd ..
npm ci --prefer-offline --no-audit --no-fund
sha256sum package.json package-lock.json >node_modules/.viewer-lock

./research/setup.sh --all
