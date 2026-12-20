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

Setup needs no root access.
Allow registry.npmjs.org, pypi.org, files.pythonhosted.org, download.pytorch.org, download-r2.pytorch.org and deb.debian.org.
Keep `node_modules`, `cloud/node_modules`, `cloud/.tools`, `research/.venv` and `research/intelligence/.venv` in the snapshot.
Maintenance checks the Node version, manifests and top-level packages, then lets uv check the current Python pins and installed dependencies.
Install new dependencies online before disconnecting.

## CPU research

Setup and maintenance run `./research/setup.sh --all` with Python 3.12.
For a smaller local install, use `./research/setup.sh` for MuJoCo or `./research/setup.sh --intelligence` for [Experiment 002](../research/intelligence/stopping/README.md#reproduce-the-results).
The viewer can run on its own with `npm ci` in the repository root.
The trainer uses PyTorch, NumPy and scikit-learn in its own environment.
The [simulation runner](../simulation-engine/README.md) only needs Node 24 or newer.
An incompatible Python environment is left intact.
Move it aside before rebuilding.

After installing both environments, run `./cloud/smoke.sh --research` to check the TypeScript runner, native Python imports and a CPU gradient offline.
The runner reads the physics source files without simulating any plays.
`./cloud/smoke.sh` runs research first with a 90-second limit, then graphics with a 30-second limit.
Running either stage directly with `--research` or `--run` skips those deadlines.
Use `./cloud/smoke.sh --help` to list options without starting either stage.
Run `./cloud/smoke.test.sh` to check argument handling and timeout settings with stubs.

## Shell environment

The cloud scripts source `env.sh`.
In each interactive Bash shell, run the following command.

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
  Both paths assert player color, pitch and changed area.
  The full smoke test normally returns 124 when a stage times out.
  It can return 137 if the stage needs a forced stop after the two-second grace period.
  Only use artifacts from a passing run.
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
