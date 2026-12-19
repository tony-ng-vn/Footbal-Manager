# Source from Bash. Keep writable caches in this checkout.
GAME_TOOLS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PATH="$GAME_TOOLS/node_modules/.bin:$GAME_TOOLS/.tools/cmake/data/bin:$GAME_TOOLS/.tools/usr/bin:$PATH"
export GAME_CHROMIUM="${GAME_CHROMIUM:-/usr/bin/chromium}"
export CMAKE_BUILD_PARALLEL_LEVEL="${CMAKE_BUILD_PARALLEL_LEVEL:-4}"
export XDG_CACHE_HOME="$GAME_TOOLS/.tools/cache"
export npm_config_cache="$XDG_CACHE_HOME/npm"
export UV_CACHE_DIR="$XDG_CACHE_HOME/uv"
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
export BLENDER_USER_RESOURCES="$GAME_TOOLS/.tools/blender"
