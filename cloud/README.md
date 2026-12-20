# Browser game development on Codex

Run from /workspace/Footbal-Manager on the Debian 13 amd64 Codex image.
The cloud smoke checks use generated fixtures. Run the root browser test for the motion viewer.
No game server or credentials are required.

| Phase | Bash command |
| --- | --- |
| Setup with internet | `./cloud/setup.sh` |
| Cached refresh before disconnecting | `./cloud/maintain.sh` |
| Interactive tools | `source ./cloud/env.sh` |
| Offline check | `./cloud/smoke.sh` |

Setup uses the base tools listed below and downloads from registry.npmjs.org,
pypi.org, files.pythonhosted.org and deb.debian.org. It needs no root access.
Keep research/.venv, node_modules, cloud/.tools and cloud/node_modules in the snapshot. Maintenance skips
installation for an unchanged Node version and intact top-level dependencies
with matching manifests. Run setup again for a forced refresh. Use setup online
after changing dependencies. The cached tools do not cover arbitrary new packages.

For optional CPU pass training, run the [isolated Python setup](../research/intelligence/stopping/README.md#reproduce-the-results) while the network is available. It also needs download.pytorch.org for the Linux CPU wheels. Keep research/intelligence/.venv in that snapshot. The standard viewer setup skips this larger install.

Every script sources env.sh. For interactive Bash add this line to ~/.bashrc
if writable, or source it in each agent shell.

```bash
source /workspace/Footbal-Manager/cloud/env.sh
```

Codex settings can supply GAME_CHROMIUM=/usr/bin/chromium,
CMAKE_BUILD_PARALLEL_LEVEL=4 and PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1.
The file also sets PATH, XDG_CACHE_HOME, BLENDER_USER_RESOURCES,
npm_config_cache and UV_CACHE_DIR relative to the checkout.
Keep setup secrets out of that file. For offline agent shells only, optionally
set npm_config_offline=true and UV_OFFLINE=1. Setting these during a cold
install would block downloads.

## What to use

- The inspected host reported 5 available CPUs with a 4 CPU quota, 33 GiB
  visible RAM capped at 32 GiB, 60 GiB free of 63 GiB, and no GPU devices.
  Use small scenes, fixed simulation ticks, seeded tests and low-resolution
  captures. Measure frame rates on actual target hardware.
- Base Node 24.22.3, npm 11.19.1 and pnpm 11.25.0 are available. Use npm ci
  here. The separate cloud tools package supplies Vite, Three.js, Rapier 3D with
  embedded WASM, Playwright Core, Sharp, pixelmatch and glTF Transform.
  Put experiments under cloud/ to resolve these imports. The viewer uses the repository root lockfile. Setup installs both packages. Bundle local assets and decoders instead of using a CDN.
- Prefer WebGL 2 for interactive previews here. For WebGPU use Three's
  WebGPURenderer and keep a WebGL fallback. Test the actual backend.
  Chromium 156 with SwiftShader failed direct WebGPU presentation on this
  image despite adapter creation. render.mjs uses a WebGPU render target
  and copies pixels to a 2D canvas for screenshots. It cannot certify native
  swapchain presentation. Use the unsafe browser flags only for trusted
  local fixtures. Mesa DRI and EGL are installed. Chromium bundles GLES
  and SwiftShader, so system libgles2 and Xvfb were unnecessary. Add Xvfb
  for headed X11 tests only.
- Compare cloud/artifacts/*-50.png and *-150.png after ArrowRight.
  Both paths assert player color, pitch and changed area. The 30 second
  timeout returns 124 on expiry. Only use artifacts from a passing run.
- Godot 4.7.2 supports headless GDScript checks. Add matching export
  templates only for a Godot project. Use Canvas 2D or Three.js for browser
  prototypes. Rapier suits collisions, while tactical outcomes can stay in
  an independent simulation. Rust, Cargo and wasm-pack were absent.
  Defer them until profiling justifies custom WASM. Then pin Rust, add
  wasm32-unknown-unknown and wasm-pack, fetch locked crates and build once
  online to cache binding tools. Unity needs a licensed editor and modules.
  Unreal's editor, source builds and shader caches strain this disk and CPU
  budget. Use dedicated runners for those engines.
- Blender 4.3.2 exports GLB headlessly. Its missing optional Draco library
  emits a warning. Use gltf-transform draco after export, as in smoke.sh.
  ImageMagick 7, Python 3.12.14 with Pillow 13 and NumPy 2.3.5, uv 0.13.9,
  FFmpeg 7.1.5 and build-essential with GCC 14 were present. Setup adds
  CMake 4.5.1 and the Debian SoX executable using the image's libsox3 for
  WAV synthesis. Use FFmpeg for codecs. No audio device is needed.
