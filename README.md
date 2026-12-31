# Football Manager

Watch two autonomous teams play a full match and trace a decision back to what an individual player saw.
The reference fixture pairs a possession side inspired by 2022/23 Manchester City with a pressing side inspired by 2019/20 Liverpool.
The players are fictional.

## Watch 11v11

Use Node 24 or later and a browser with WebGL 2.
In Codex Cloud, source `cloud/env.sh` in Bash first.
Run `npm ci` once in a new checkout, then start the match from the repository root.

```bash
npm run match
```

The viewer opens at [kickoff](http://127.0.0.1:5188/eleven.html?seed=83167).
The opening example uses seed 83167 because both sides create chances.
Use the seed control to restart or generate a different match.
Press Space to pause, C to change camera or R to replay the last ten seconds.
In Tactical, select a shirt number to see that player's information and intention.
The simulation runs through two 45-minute halves with a change of ends.
Keepers use their feet, touchline restarts are kicked, and fouls and cards are outside the current rules.

### Study a passage with the staff

Run `npm run film` for a [short 11v11 passage](docs/FILM_ROOM.md) from the same engine.
Watch City 8 below the centre circle at normal speed. Press V, choose **The run beside City 6**
and ask "Why did we get trapped here?" Try **Play through**, then "Move him three metres wider."
Drag the dotted shirt to revise the idea. **Back to match** restores the game.
The offline demo works locally. **Ask Codex** uses an existing ChatGPT sign-in only when selected.
V also opens review in the usual full match. R keeps its ten-second replay.

Run `npm run build:match` to type-check the 11v11 viewer and its worker and bundle them without the research directory.
Run `npm run test:eleven -- --built` to compare that bundle with the Node simulation.
Serve `artifacts/build/match` at the site root and open `/eleven.html`.
The full `npm run build` still checks the labs and writes to `dist`.

Both builds retry a failed entry module download once. Pages with an initial stylesheet
also retry that download once. A Content Security Policy that allows only external scripts
blocks these retries. If you use CSP, authorize the inline recovery scripts with a
per-response nonce or add their exact hashes to your script policy. Run this from either
output directory after building. The first hash covers stylesheet recovery and the
second covers entry recovery on all module pages. Keep the 3D viewer's existing
WebAssembly permissions when adding the hashes.

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
import { hash } from 'node:crypto'
const html = readFileSync('eleven.html', 'utf8')
for (const [, code] of html.matchAll(/<script>(.*?)<\/script>/gs)) {
  console.log('sha256-' + hash('sha256', code, 'base64'))
}
JS
```

See the [viewing guide](docs/match-lab.md#watch-the-autonomous-match) for inspection, headless runs and replay checks.
The development server also serves [Match Lab](http://127.0.0.1:5188/) with 3v3, possession drills and scripted previews.

[Design roadmap](docs/ROADMAP.md) | [Agent handoffs](docs/HANDOFF.md) | [Cloud tools](cloud/README.md)

### Quick checks while editing

Run `npm run check` for headless tests related to staged, unstaged and untracked files.
In a clean checkout it checks committed changes since the common ancestor with your local `origin/main`. It never fetches.
To focus on specific files, use `npm run check -- src/ball-replay.ts` with one or more paths from the repo root.
The command follows direct and indirect imports. An unknown path, missing Git information or empty change list selects all headless tests.
It cannot infer computed imports or runtime file reads. Run `npm test` and `npm run build` before publishing code.

The test selector and simulator fingerprint reuse import lists in `artifacts/imports`.
On a local miss, trusted Git worktrees can also share up to 512 source digests and their relative import spellings in `football-imports/sources.json` in the Git common directory (256 KiB total).
Both tools reread current files and resolve each import from its current location. The cache contains no test or simulation results.
If Git metadata is missing or unsafe, scans stay local. You can remove either cache while idle.

For 11v11 worker parity run `npm run test:eleven -- --worker-only`. Use [the rendered checks](docs/match-lab.md#watch-the-autonomous-match) for viewer changes.

Run `npm run typecheck:watch` from the repo root during a series of TypeScript edits.
The first pass loads the project. Later passes reuse the compiler state.
Look for a new error count after each save. If no new pass appears, restart the watcher or run `npx tsc --noEmit` once.
Stop the watcher with Ctrl+C. Run `npm run build` for a fresh check and the production bundle.

## Research pilots

Use Node 24 or newer from the repository root.
In Codex Cloud, run `source cloud/env.sh` in Bash first.
Replay the frozen pilot with Python 3, or install the CPU trainer with uv and Python 3.12 to run a new fit.

```bash
python3 research/experiments/run.py --replay
./research/setup.sh --intelligence
research/intelligence/.venv/bin/python research/experiments/run.py --validate-only
```

Open `artifacts/experiments/timing-pilot/replay.html` for the published comparison or `validation.html` for the new fit.
To explore three development plays, run `python3 research/experiments/report.py --contacts --out artifacts/contacts.html` and open that file.
For a new hypothesis, start with `--config PATH --validate-only` and use `--resume` for final evaluation if the chosen model passes the planned checks.
See the [experiment guide](research/experiments/README.md) for configurations, resuming and past decisions.
To measure simulation alone, run `node simulation-engine/run.ts --pilot` with the [headless runner](simulation-engine/README.md).

## Match Lab · One possession

Choose **2v1 possession** from the scenario menu or open `/?layout=possession`.
Watch Amber approach the ball while Cobalt screens a passing lane.
The trial pauses when someone establishes control or after six seconds.
Press Space to replay.
Use **Inspect** to change the defender's starting Y coordinate, change the seed or track a shirt number.
Select a player to see the latest sighting, intended movement and actual contact speeds.

With seed **482917**, try **8 m**, **5 m**, then **7 m**. The same kick reaches Amber #7, gets controlled by Cobalt #3, or glances away loose, respectively. These are observed examples. The slider changes only the starting position.

Run this comparison headlessly from the repository root with Node 24.

```bash
node --input-type=module -e '
import { recordPossession, startingWorld } from "./src/possession.ts"
for (const y of [8, 5, 7]) {
  const end = recordPossession(startingWorld(482917, y)).at(-1)
  console.log(y, end.control ?? "loose", end.touches)
}'
```

The [drill](src/possession.ts) samples exact observations at 20 Hz. Players choose from those snapshots before anyone moves. Acceleration and turning are bounded. A swept boot disc resolves contact through the Ball Lab impulse and turf physics at 120 Hz. The pass uses a fixed ground swing. Cushioning has lower restitution and friction. A single effective boot and simple body discs approximate movement. The rendered gait and enlarged display ball are cosmetic.

Control requires a prior touch and at least 0.2 seconds with the ball below 12 cm clearance, within 85 cm of the player and below 1.6 m/s relative horizontal speed. This diagnostic never attaches the ball to a player. Close impulses from one continuing touch are grouped in the inspector. In development, `window.__MATCH__.getPossession()` returns a detached snapshot including observations, intents, ball state and touch history. Playback uses the recorded ticks. Restarting recomputes from the seed and offset.

## Match Lab · Pass timing

Choose **Pass timing → Example**, then compare **Rule**, **Untrained**, **Early** and **Best** on the same play. **Inspect** shows what #8 saw before starting the approach. Try seed **12387** to see waiting backfire. The [experiment journal](research/intelligence/README.md) covers training, test results and the failure against reactive defenders. Choose **Walkthrough** to step through both outcomes, change the defender and replay all 60 training epochs. Training is optional.

Choose **Pass timing → Read defender** to run [Experiment 002](research/intelligence/stopping/README.md). Compare **Go now**, **One look** and **Watch #3** on the same play. The [standalone results](results.html) show the [kick strength study](research/intelligence/power/README.md) on play 110010. Expand the timing experiment to inspect all 11 start times, test scores and training updates. Open the HTML file locally or visit `/results.html` on the development server. The model runs in the browser without Python.

## Viewer and scripted layouts

In the prepared cloud environment, run from the repository root.

```bash
source /workspace/Footbal-Manager/cloud/env.sh
./cloud/maintain.sh
npm run dev
```

Elsewhere, use Node 24 or newer, `npm ci` and `npm run dev`.
Match Lab opens at `/` on one minute of autonomous 3v3 with seed 42.
Use `/?seed=42` for a [shared replay](docs/match-lab.md).
WebGL 2 draws the 3D scene, with a flat pitch available for 3v3 if WebGL is unavailable.

Use Space to pause or resume, the arrow keys to step through the match, R to restart and C to change the camera.
Choose **Inspect** or a shirt number for the player's view, intention and physical result.
Drag the timeline to seek.
The scenario menu also opens the training examples, Ball Lab and the scripted 24-second motion previews (11v11, 1v1, 2v2 and 5v5).

- `npm test` runs the headless checks. `npm run build` type-checks and bundles the viewer.
- `npm run test:browser` starts a temporary local Vite server, tests Chromium using SwiftShader and saves captures to `artifacts/`. Set `GAME_CHROMIUM` for a different local Chromium executable.
- In development, `window.__MATCH__` exposes `getState()`, `pause()`, `resume()`, `step(ticks)` and `restart(seed)`.
  State is a detached snapshot at the last whole tick.
  Drills also expose `loadScenario(id)` for `possession`, `timing`, `full`, `duel`, `cover` and `small`.

### Reusing headless checks between worktrees

For fast feedback on known test files, run `npm run test:reuse -- tests/eleven.test.ts tests/eleven-shape.test.ts`. Omit the paths to check all headless files. The output marks each file `RUN` or `REUSED`. A hit reports a previous pass, never a new execution. Keep `npm test` for fresh isolated verification before publishing.

Only reviewed deterministic tests with static local inputs qualify. The runner compares the test, local TypeScript imports and re-exports, statically imported untrained, early and best intelligence checkpoints, package metadata, its own source, Node version, platform and architecture. It reads working files, including uncommitted edits. Failures, unfamiliar tests, external imports, dynamic inputs and coverage runs execute fresh. Browser checks and benchmarks are separate.

On macOS and Linux start `node tools/test-reuse.mjs [test paths...]` directly. Matching passes need no slot. When all requested tests are eligible, linked worktrees requesting the same set take turns before joining the check queue. Each verifies its own inputs again. Only remaining misses use Python 3 and the check slot, which rechecks after admission. Waiting for the first checkout counts against the queue budget. Use this on one local filesystem with a common PID namespace. Use `FM_COMPUTE_WAIT=300` for a longer queue. Inside a scheduled job the runner uses the existing reservation.

Linked worktrees of one trusted Git repository share up to two distinct passing input sets per eligible test under `football-test-passes` in the Git common directory. Each lookup checks the recorded inputs against the current checkout. A third successful version replaces the oldest saved pass. Hits leave the order unchanged. Each test's record is limited to 64 KiB. Older runners can replace this history with a single record, causing a fresh run on the next switch. Separate clones are independent.

To discard records, remove that directory when idle. Review the allowlist in `tools/test-reuse.mjs` when a test gains runtime inputs. The static checks cannot prove determinism.

### Working on a shared machine

Start with [quick checks](#quick-checks-while-editing) or a known test file such as `node --test tests/eleven-recording.test.ts`.
For a headless pass while other jobs are running, use `npm run test:shared`.
It runs the same files in one Node process, so the files share imports and global state.
Keep `npm test` for isolated verification. It runs one file at a time inside a scheduled command and keeps the Node runner's default parallelism outside it. To preserve isolation on one available slot, use `node --test --test-concurrency=1 tests/*.test.ts`.

`npm test` and `npm run check` use Node's compile cache in `artifacts/node-compile-cache` to reuse compiled modules across isolated processes in this checkout. Tests still execute on every run. Set `NODE_DISABLE_COMPILE_CACHE=1` to opt out. Coverage runs skip the automatic cache.

On a shared Mac or Linux host with Python 3, run `python3 tools/compute.py --status` to see this user's slots across clones and worktrees.
When several sessions queue work, start the scheduler directly from the repository root. This keeps an extra npm process out of memory during the wait. Put any npm command after the scheduler's `--` so it starts only when admitted. The npm shortcuts below use the same locks.

```sh
python3 tools/compute.py --lane check -- node tools/test-related.mjs src/ball-replay.ts
python3 tools/compute.py --lane check -- node tools/test-related.mjs --all
python3 tools/compute.py --lane check --wait 300 -- npm run build:incremental
python3 tools/compute.py --lane check --wait 300 -- npm run build:match
python3 tools/compute.py --wait 300 -- npm run test:browser
```

From this repo root, the scheduler defaults standalone `npm test`, `npm run test`, `npm run check`, `npm run build`, `npm run build:incremental`, `npm run build:match` and `node tools/test-related.mjs [paths...]` to the check slot. Other commands, including shells, npm commands with extra arguments and `--each` series, default to compute. Explicit lanes still win. Use the same lane for builds and concurrent readers of their output, or run them sequentially.

The compute, batch and check slots each have a short queue and a normal queue. Only the front request of each queue competes for that slot. A brief check can run between long jobs, and a burst of brief checks cannot all reserve places ahead of a normal job. This does not guarantee strict ordering. Counts include both queues. No additional jobs run in parallel.

Standalone builds and the worker-only 11v11 check use the short queue automatically. The worker still needs the compute slot. For a custom smoke check known to finish in a few seconds, use `python3 tools/compute.py --short -- COMMAND`. The flag changes queue placement only within compute or check. Keep longer commands, benchmarks and unknown workloads on their normal queue. Older schedulers still respect the same slots but do not participate in turn taking.

Each slot runs one foreground command at a time. One short check can run alongside heavy work unless memory pressure is critical. Two heavy jobs can overlap only when one uses the batch slot and both pass the capacity check.

- Use `npm run check:queued -- src/ball-replay.ts` for related tests and `npm run test:queued` for the isolated suite. Both take the check slot and run one test file at a time.
- Keep browsers, training and general heavy jobs on the default compute slot. Submit independent steps separately.
- Use `--lane batch` for bounded single-worker simulations with independent outputs. Add `--short` for brief batch probes so they can take a turn between longer batches. Never run two writers to the same output directory. Keep memory-heavy jobs and browsers out of this slot.
- Use `--lane exclusive` for timing measurements or memory-heavy jobs that need the whole host. Only one exclusive request at a time competes for the heavy slots across updated checkouts. The rest wait outside the heavy gate and count towards the compute queue. The selected request reserves both heavy slots, then waits for the check slot. All waits share one deadline.

```sh
npm run compute -- --lane check -- node --test --test-concurrency=1 tests/eleven-recording.test.ts
FM_COMPUTE_WAIT=300 npm run build:queued
npm run compute -- --lane exclusive --wait 0 -- node simulation-engine/run.ts --pilot --workers 1
```

For simulation experiments, including standalone archives, run only one CPU simulation worker at a time across the entire reservation. This applies in compute and exclusive too. Both `--lane exclusive` and `FM_COMPUTE_SERIAL=1` reserve all scheduler slots, but neither limits arbitrary child processes or threads. Honor `FM_COMPUTE_SLOT` in custom launchers. Avoid outer Python pools and parallel shell jobs.

Pass independent batches directly to the scheduler with repeated `--each` arguments. It runs them serially and releases the slots between batches. Each value becomes one final argument in a fresh process. For example, run two short headless openings or benchmark two seeds in separate reservations.

```sh
python3 tools/compute.py --lane exclusive --each=--seed=83167 --each=--seed=42 -- node tools/play-match.ts --seconds 1
python3 tools/compute.py --lane exclusive --wait 300 --each=--seed=83167 --each=--seed=42 -- node tools/bench-eleven.mjs
```

Each case gets its own queue deadline. Progress goes to stderr. The first failure or timeout stops the series and earlier cases may have completed. Allow for all waits and runs in any outer timeout. Keep a baseline and candidate pair, shared warm-up or continuous measurement together in one case. Only split runs that can restart independently and write separate outputs. Process startup can increase total runtime.

Use the check slot for short standalone builds so a long simulation cannot hold up the build queue. Builds and headless tests take turns in that slot. Keep browsers, benchmarks and multi-stage shells on their heavy slots. Schedule a build and a browser run separately.

- `npm run build:queued` uses TypeScript's per-checkout cache in `artifacts/build.tsbuildinfo` and runs Vite after a clean type check. The first pass populates the cache.
- `python3 tools/compute.py --lane check -- npm run build` runs a fresh type check. Both production commands write to `dist`.
- `npm run build:match:queued` builds only the match viewer and worker in `artifacts/build/match`.

Keep writers and consumers of the same output directory sequential, including previews of the standalone match. Explicit lane selections still apply to direct scheduler calls.

Heavy jobs check capacity when the shared lock becomes available. They can overlap after a backlog clears if the host has recovered. They run one at a time when pressure is high or unknown. Sharing requires at least four CPUs and a one-minute load average below the CPU count minus two. It also requires normal macOS memory pressure or at least 4 GiB available on Linux. A detected CPU or memory cap at the cgroup v2 root disables sharing. These are admission checks. They cannot predict a later spike or enforce a process memory limit.
At critical macOS memory pressure or below 1 GiB available on Linux, new jobs reserve all slots, including short checks. Linux also checks the remaining allowance at the cgroup v2 root when capped. The scheduler rechecks after waiting and keeps the original deadline. It leaves running jobs alone. Use `npm run compute -- --status` to see a critical pressure warning.
Set `FM_COMPUTE_SERIAL=1` on a command to reserve all slots, for example `FM_COMPUTE_SERIAL=1 npm run test:queued`.
Keep the lock files in `~/.cache/football-match-lab`. When an exclusive job is waiting at the heavy gate, new heavy requests from updated checkouts cannot pass it. This does not guarantee strict arrival order across lanes. Older compute jobs block both heavy slots. Older status tools cannot distinguish shared holders and may show a stale PID.
Status shows active PIDs, approximate wall time since slot acquisition and any visible waiters with their oldest total wait across slots.
A heavy slot marked `blocked` is free but cannot admit a job while another request is waiting at the heavy gate.
Only updated schedulers advertise waiters. Counts are a snapshot, include no command lines and do not predict completion or queue order.
Use `npm run compute -- --status --lane check` to inspect just the check slot.
The default wait is 60 seconds. For a longer queue, use `FM_COMPUTE_WAIT=300 npm run test:queued` to wait up to five minutes in one submission.
An explicit `--wait` takes priority over the environment. Use `FM_COMPUTE_WAIT=0` to skip a busy slot immediately.
Exit 75 with a "not started" message means the queue limit expired before launch.
Admission time goes to stderr. The command keeps its exit status and has no runtime timeout from this wrapper.
Set an outer timeout long enough for both waiting and execution. Schedule short resumable batches so others can run.
The wrapper sets RL, common numerical, Rayon and Go thread defaults to one. The Python and TypeScript match pools cap explicit worker requests at one while scheduled. Pass explicit worker limits to programs with their own flags.
Only cooperating foreground jobs that keep the inherited lock descriptor participate. Do not wrap watch servers, detached processes or a second queued command.
Keep external resource limits in place.

A shared runner may count queue time against your deadline.
Reserve enough time for a measured batch before starting it. If the runner declines a job, record it as unrun and keep the inputs.
For example, resume the [timing pilot](research/experiments/README.md) with its existing plan and cache instead of starting a fresh fit.
For [simulation batches](simulation-engine/README.md), use `--workers 1` on one available slot and omit `--refresh` to reuse matching work.

## Ball Physics Lab

Open **Ball Lab** from Match Lab or visit `/ball.html` on the same Vite server. Pick a swing, drag the contact point or change the sliders, then press **Kick**. Changing a setting previews a new shot. Try moving the point outside the ball to miss, or use **Bending** and **Overhead** to see sideways drift. Presets keep the selected surface and crosswind.

Space plays or pauses, ← and → step, R resets and C cycles cameras. Drag the timeline to seek or choose 0.25× for slow motion. The dashed forecast and bounce rings show the recorded path ahead. Range is horizontal displacement from the start. Height is clearance under the ball.

### Check Ball Lab in Codex Cloud

From the prepared repo run `source cloud/env.sh`, then `npm run dev`. Verify with `npm test`, `npm run build` and `npm run test:browser`. Keep tests focused on physical behavior, reproducible replay and one browser path that checks the rendered trail. Avoid fixing provisional tuning values in assertions.

- `src/physics/shot.ts` records a stationary 0.43 kg ball struck at (−30, 0) m. Tick zero captures impact. Recording ends at rest, the first sample reaching a pitch edge, or 20 seconds. Replay samples the recording at 120 Hz. In development, `window.__BALL__` exposes `getState()` (a detached snapshot), `pause()`, `resume()`, `step(ticks)` and `seek(tick)`.
- The lab uses a moving point with effective striking mass. Offsets are transverse to the swing. Right and up are positive in the contact map. A radial offset of 11 cm or more misses. Positive azimuth and crosswind point toward the near touchline. Launch speed and spin follow from contact impulses.
- Drag, spin lift, friction, rebound and rolling coefficients are provisional. Wind acts during flight. Bounce rings mark the first sample after each rebound. The viewer enlarges the ball for visibility. Posts and nets are visual only. This rig runs separately from scripted Match Lab playback. Full-body biomechanics remain a separate design discussion.

## Body Lab

Choose **Body Lab** from the Match Lab scenario menu or open `/body.html`.
Move with WASD or click the pitch. Press K to kick, B to place the ball and Space to pause.
**Mocap review** lets you inspect all four fitted recordings on the same skinned player.
See the [controls, editable assets, reproduction commands and motion rights](docs/body-lab.md).

## Reinforcement learning

[research/rl](research/rl/README.md) trains and tests learned decisions on the same 3v3 and 11v11 engine, offline.
It covers team descriptions, rollouts, evolution strategies, PPO, paired held-out evaluation, Elo ladders and replay recording.
Read its [protocol](research/rl/PROTOCOL.md) before starting an experiment.

## Body and learning research

See the [headless balance experiment](research/README.md) for setup, training data and compute costs. It runs separately from the viewer and Ball Lab.
