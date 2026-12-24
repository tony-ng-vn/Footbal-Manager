# Learned teams play in the game exactly as in research

The game runtime in [src/learned](../../../../src/learned/README.md) re-implements each frozen policy without importing `research/`.
These checks show the re-implementation plays the same matches as the research code, bit for bit. They also show that the default game is unchanged and that the browser computes the same bits as Node.

All seeds come from game-runtime's eval sub-block, starting at 1,160,000,000.
Hashes are SHA-256 over `JSON.stringify` of the event list and of the final frame, as in `tools/play-match.ts`.
Code: `b30d5b6e` on `utkarsh/rl-foundation`, Node 22.21.1 on arm64 and Chrome for macOS.

## 1. The default game is unchanged

`node tools/play-match.ts --seed <seed>` plays a full 90-minute match through `match()`.
It ran once on the pre-runtime tree (`04409748`) and once on the runtime tree.

| Seed | Score | Event hash | Final hash | Coach hash |
| --- | --- | --- | --- | --- |
| 83167 | 2-1 | same (`c67b732c…`) | same (`ce37d34d…`) | same (`a670882f…`) |
| 20261220 | 0-0 | same (`12ff465a…`) | same (`7a056014…`) | same (`d1bcf4d3…`) |
| 4242 | 0-0 | same (`64573b43…`) | same (`56268866…`) | same (`fb9ff807…`) |

Without `home` or `away`, the pages build the same fixture object and pass the worker no tune.
`src/small-match` is unchanged, and the Match Lab calls the same `watch(seed)` when no preset is named.
On both trees, `watch(42)` gives event and final-frame hash `8216ea8c…`, ending 1-1.
Learned presets load as separate chunks only when a URL names one.

## 2. Each preset plays as research plays it

`parity.ts` plays every preset on 8 fresh seeds: home on even-indexed seeds, away on odd ones, against the hand-written team.
The game path is the code the pages run:
- 11v11: `record()` with `learnedOptions()`, as in the match worker.
- 3v3: `watchLearned()`, the Match Lab builder.

The research path is the research harness running the frozen research modules:
- `research/rl/core/arena.ts` with the preset's TeamSpec.
- For a preset with a finisher, 07's `forward.ts` `learned()` wraps a brain that research's own `build()` makes.

`changed` counts the seeds where the preset's match differs from the default match, so a preset that never acted would show here.

| Format | Length | Seeds | Checks | Identical |
| --- | --- | --- | --- | --- |
| 3v3 | 60 s | 1,160,000,000 to 007 | 80 | 80 |
| 11v11 | 120 s (two 60 s halves) | 1,160,000,000 to 007 | 88 | 88 |

| Preset | 3v3 identical | 3v3 changed | 11v11 identical | 11v11 changed |
| --- | --- | --- | --- | --- |
| evolved-plan | – | – | 8/8 | 8 |
| pass-value | 8/8 | 8 | 8/8 | 8 |
| release-timing | 8/8 | 7 | 8/8 | 3 |
| press-or-cover | 8/8 | 7 | 8/8 | 8 |
| offball | 8/8 | 8 | 8/8 | 8 |
| gaze | 8/8 | 8 | 8/8 | 8 |
| finisher | 8/8 | 4 | 8/8 | 0 |
| finisher-unlimited | 8/8 | 4 | 8/8 | 0 |
| league-dna / league-champion | 8/8 | 8 | 8/8 | 8 |
| shoot-from-anywhere | 8/8 | 8 | – | – |
| place-contact | – | – | 8/8 | 8 |
| look-around | 8/8 | 8 | 8/8 | 8 |

The finisher acts only when its player is about to shoot.
It never acted in the 11v11 two-minute checks, so section 4 tests it over full matches.
Rows: [3v3.json](3v3.json), [11v11.json](11v11.json).

## 3. Stacks play as research composes them

One preset can combine a plan, brain options, several modules and the finisher. Each module wraps the hooks built before it.
Two stacks were checked on seeds 1,160,000,300 to 303, alternating sides:
- every module plus look-around;
- the same with the no-limit finisher, plus in 11v11 the evolved plan and placeContact.

The game path and research path were identical in 3v3 (60 s, 8 of 8) and in 11v11 (120 s, 8 of 8).
`tests/learned.test.ts` keeps one such stack per format in `npm test`.

## 4. Full 90-minute matches

`full.ts` plays 90 minutes with learned teams on both sides, then the default match on the same seed.

1. Seed 1,160,000,500:
   - home: every module, the evolved plan, look-around, placeContact and the legal-leg finisher;
   - away: the no-limit finisher with placeContact, as evals-finishing plays it.
2. Seed 1,160,000,501 (`--finishers`): the two finisher presets alone, legal-leg at home and no-limit away. Any change from the default match comes from the finisher.

| Match | Path | Score | Events | Event hash | Final hash |
| --- | --- | --- | --- | --- | --- |
| 1 | game (`record()`) | 6-0 | 11,060 | `6df31ff7…` | `94a5d73a…` |
| 1 | research (`build()` + 07 `learned()`) | 6-0 | 11,060 | `6df31ff7…` | `94a5d73a…` |
| 1 | default game | 0-1 | | different | |
| 2 | game (`record()`) | 0-5 | 9,949 | `0bae5194…` | `96c49eed…` |
| 2 | research (07 `learned()`) | 0-5 | 9,949 | `0bae5194…` | `96c49eed…` |
| 2 | default game | 0-1 | | `c3e5bf90…` | |

Both matches are identical between the game and research and differ from the default.
The finisher acts in 11v11 and plays as research plays it.
One seed is not an evaluation, so leave the scores to the evals.
Data: [full-match.json](full-match.json), [full-match-finishers.json](full-match-finishers.json).

## 5. The browser computes the same bits

Chrome and Node disagree in the last bit of native `tanh`, `exp`, `sin`, `cos`, `atan2` and `acos`.
Over 20,000 inputs they differed on 3 to 18%, while `hypot` and `sqrt` always agreed.
The learned modules therefore use `src/learned/math.ts`.
It ports fdlibm `tanh`, `expm1`, `sin`, `cos`, `atan`, `atan2` and `acos` with an exact fused multiply-add at each point where Node's arm64 build contracts one.
Results were checked against Node's own:
- `tanh` and `expm1`: 3.3 million inputs, 0 differences;
- `sin`, `cos`, `atan`, `atan2` and `acos`: 2 million inputs each, plus the signed-zero and infinity cases, 0 differences;
- the same ports return identical bits in Chrome.

`browser.mjs` loads the real pages in Chrome through playwright-core with every preset:
- `eleven.html` runs the worker to a tick, and the events the worker posted are compared with Node's `record()` over the same ticks;
- the Match Lab steps to the end of the minute, and the final frame is compared with Node's.

Seed 1,160,000,200, 60 simulated seconds (1,200 ticks) per page, each pair in a fresh browser context, software WebGL:

| Page | Home v away | Scoreboard | Browser = Node |
| --- | --- | --- | --- |
| eleven.html | pass-value v release-timing | MCI · Pass value, LIV · Release timing | yes (108 events) |
| eleven.html | press-or-cover v offball | MCI · Press or cover, LIV · Off-ball runs | yes (104 events) |
| eleven.html | gaze v finisher | MCI · Learned gaze, LIV · Finisher | yes (131 events) |
| eleven.html | finisher-unlimited v league-dna | MCI · Finisher (no leg limit), LIV · League DNA | yes (112 events) |
| eleven.html | place-contact v look-around | MCI · Place contact, LIV · Look around | yes (129 events) |
| eleven.html | evolved-plan v hand-written | MCI · Evolved plan, LIV · Hand-written | yes (91 events) |
| Match Lab | pass-value v release-timing | Amber · Pass value, Cobalt · Release timing | yes (final frame) |
| Match Lab | press-or-cover v offball | Amber · Press or cover, Cobalt · Off-ball runs | yes |
| Match Lab | gaze v finisher | Amber · Learned gaze, Cobalt · Finisher | yes |
| Match Lab | finisher-unlimited v league-champion | Amber · Finisher (no leg limit), Cobalt · League champion | yes |
| Match Lab | shoot-from-anywhere v look-around | Amber · Shoots from anywhere, Cobalt · Look around | yes |

No page or worker error occurred.
The browser records and screenshots stay outside git in `artifacts/rl-evals/game-runtime/` (`browser.json` and one PNG per pair).

The match worker builds the match ahead of playback.
A second run timed 60 simulated seconds per page, from navigation to the last packet, so page load counts against the worker.
It used software WebGL on the same busy machine:

| eleven.html | Simulated s per wall s |
| --- | --- |
| hand-written v hand-written (the default page) | 10.1 |
| pass-value v release-timing | 11.2 |
| press-or-cover v offball | 13.9 |
| gaze v finisher | 14.7 |
| finisher-unlimited v league-dna | 14.4 |
| place-contact v look-around | 13.3 |

Learned teams keep the browser worker more than 10× ahead of real time, as fast as the default page within the noise.
The first page includes Vite's cold compile.

## 6. Run-time cost

`cost.ts` plays 60 s of 11v11 on seed 1,160,000,400 with the preset on both sides, so all 22 players are learned.
It times every player decision through the match's `wrap` hook and keeps the best of 3 interleaved rounds, because other jobs shared the machine (load average about 10).
Each player decides 20 times a second, 441 decisions per simulated second in all.

| 11v11, both sides | µs per decision | vs hand-written | Simulated s per wall s |
| --- | --- | --- | --- |
| hand-written | 22.4 | – | 83 |
| evolved-plan | 23.0 | +0.5 | 81 |
| pass-value | 18.6 | −3.8 | 97 |
| release-timing | 22.3 | −0.2 | 84 |
| press-or-cover | 25.3 | +2.9 | 75 |
| offball | 29.1 | +6.6 | 67 |
| gaze | 25.2 | +2.8 | 75 |
| finisher | 23.2 | +0.7 | 80 |
| finisher-unlimited | 24.0 | +1.6 | 78 |
| league-dna | 19.7 | −2.7 | 91 |
| place-contact | 25.1 | +2.7 | 74 |
| look-around | 24.8 | +2.4 | 77 |
| every module, both brain options and the finisher | 33.5 | +11.1 | 58 |

A negative cost means the team chose differently and its hand-written part had less to evaluate.
Most modules run their network only at certain moments:
- release-timing: when a swing starts;
- press-or-cover: for the first pursuer;
- gaze: every fifth look;
- offball: every eighth look;
- the finisher: during a shot.

Each network evaluated alone, with the portable tanh:

| Module | Network | µs per evaluation |
| --- | --- | --- |
| pass-value | 16→1 | 0.07 |
| press-or-cover | 39→16→1 (× 5) | 6.1 |
| release-timing | 39→24→3 | 9.9 |
| gaze | 29→32→7 | 12.0 |
| offball | 36→32→32→2 (× 2, mirrored) | 26.0 |
| finisher | 37→64→64→4 (× 2, mirrored) | 59.0 |

In the 3v3 Match Lab, a minute builds at 327× real time with the hand-written teams. With every module on both sides it builds at 232×.

**Verdict: 22 learned players at 20 Hz fit in real time with a wide margin.**
- The heaviest stack adds 11 µs per decision, about 5 ms of compute per simulated second.
- In Node, the full 11v11 match with that stack on both sides still runs 58× faster than real time.
- In Chrome, the worker stays more than 10× ahead of real time with learned teams (section 5).

## Reproduce

```sh
node research/rl/evals/parity/parity.ts --format 3v3 --count 8 --out research/rl/evals/parity/3v3.json
node research/rl/evals/parity/parity.ts --format 11v11 --count 8 --out research/rl/evals/parity/11v11.json
node research/rl/evals/parity/full.ts --out research/rl/evals/parity/full-match.json
node research/rl/evals/parity/full.ts --finishers --seed 1160000501 --out research/rl/evals/parity/full-match-finishers.json
node research/rl/evals/parity/cost.ts --out research/rl/evals/parity/cost.json
GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node research/rl/evals/parity/browser.mjs
node research/rl/evals/parity/presets.ts --write   # regenerate presets from the frozen research specs
```
