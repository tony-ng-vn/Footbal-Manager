# Does the RL work play in the game, and does it make our players better?

The [ten studies](../SHOWCASE.md) trained and tested policies in the research harness. This suite asks three follow-up questions:

1. Do those policies run in the game itself?
2. Do they make our players better at football where people watch, in the 11v11 viewer and the 3v3 Match Lab?
3. Is the code that produced them trustworthy?

Six groups ran it on fresh seeds (1,100,000,000 to 1,199,999,999), each registering its expectation before scoring.

**Short answer.**
- **Every policy now runs in the shipped game,** chosen by URL, and plays bit for bit as it did in research.
- **Four learned skills make the 11v11 side better in full matches:** the evolved coach plan, look-around scanning, off-ball positioning and, most of all, the learned finisher.
  - **A stack of skills alone,** without any "shoot more" component, wins 23 of 24 seeds.
- **This engine also rewards simply shooting more.** A hand-written shoot-more control wins every 11v11 seed, and no learned 3v3 team beats its 3v3 equivalent. Results that are mostly shooting volume are marked as such below.
- **The audit found no critical problem.** Every final it replayed reproduces exactly, and no learned player exceeds a physical limit.

The full tables are in [SCORECARD.md](SCORECARD.md), built by `node research/rl/evals/scorecard.mjs`. It holds 237 results from 685,328 games, drill chances and replays, about 20.8 CPU hours, plus the parity checks. Each group's registration, method and caveats are in its own `EVAL.md`.

## 1. The policies run in the game

[parity/PARITY.md](parity/PARITY.md) · [src/learned](../../../src/learned/README.md)

- **How they are loaded.** The game has a runtime for learned teams in `src/learned/`. It imports nothing from `research/`, and loads a preset only when the URL names one:
  - `eleven.html?seed=83167&away=finisher-unlimited`
  - `eleven.html?seed=1110000018&home=best-skills`
  - `/?seed=42&away=league-champion`
- **Presets.** 16 for 11v11 and 11 for 3v3. For the learned finisher, use `finisher-unlimited`: the `finisher` preset carries 07's legal-leg weights, which do nothing in the game. That covers every trained policy plus the stacks and the control. The scoreboard names each side's brain.
- **Same matches as research.** The game's own path and the research harness produced identical event hashes:
  - 80 of 80 3v3 games;
  - 88 of 88 11v11 games;
  - full 90-minute matches with stacked teams;
  - in Chrome as well as Node. Chrome needed portable `tanh`, `exp` and trig functions, because its built-ins round differently.
- **Default game unchanged.** Without a preset the default game is byte-identical (seeds 83167, 20261220 and 4242, and `watch(42)`), and `npm test` passes 232 of 232.
- **Cost.** A learned decision costs microseconds. A full side of 22 learned players at 20 Hz uses under 1.5% of one core, so learned teams play in real time in the browser.
- **Filmed in the real viewer.** Two tabs of `eleven.html` on seed 1,130,200,017 differ only in `away=finisher-unlimited`. The learned side scores at 10:45; the hand-written tab stays 0–0.

## 2. What got better in the 11v11 game

[eleven/EVAL.md](eleven/EVAL.md) · [finishing/EVAL.md](finishing/EVAL.md)

**Setup.** The viewer's own fixture: a possession side at home against a pressing side, keepers on. One side carries the policy, paired against the unchanged fixture on the same seed. 24 seeds, full 90-minute matches unless marked "15 min". Both the normal and the bootstrap 95% interval must clear zero.

| Skill | Measured in the game | Result (95%) | Reading |
| --- | --- | --- | --- |
| **Learned finisher (07), no leg limit** | goals per 90, intensity side, 48 openings × 2 sides | **+0.73** (+0.45 to +1.01); goals per shot 0.128 → 0.247 | **Win.** Shots barely change; the ball goes further from the keeper |
| **Evolved coach plan (01)** | goal difference per 90, possession side | **+1.33** (+0.78 to +1.88); 3–27 becomes 12–4 over 24 matches | **Win.** It turns the possession side into a high press: high recoveries 12 → 34 per 90 |
| **Look around (10)** | goal difference per 90, both sides | **+0.35** (+0.02 to +0.69); direct receptions +31 and +21 per 90 | **Narrow win.** The scanning skill shows on both sides |
| **Off-ball positions (05)** | goal difference per 15 min, both sides | **+0.17** (+0.003 to +0.33) | **Narrow win,** pooled only |
| **Shot placement (09)** | goal difference per 90 | −0.06, no clear difference; aim error 0.044 → 0.006 rad | The aim carries over exactly; goals don't follow |
| Finisher trained with the leg limit (the `finisher` preset) | goals per 90, intensity side, 48 openings | −0.20 (−0.48 to +0.09); on target 93% → 62% | No clear difference. The skill in the game is `finisher-unlimited` |
| Finisher + shot placement | goals per 90, against the finisher alone | −0.04 (−0.40 to +0.31) | They fix the same fault and do not stack |
| Release timing (03), press or cover (04) | goal difference per 15 min | level | No clear difference |
| League DNA (08) | goal difference per 15 min | **−0.67** | Loss: a 3v3 style that fails on the full pitch |
| **Best skills** (01 + 10 + 09 + 05, no shoot-more) | goal difference per 90 | **+1.79**: possession +1.96 (+1.41 to +2.51), pressing +1.63 (+0.95 to +2.30) | **Win on 23 of 24 seeds,** at 6.7 to 13.4 shots per 90 |

**The shoot-more control.** The hand-written sides rarely shoot: the possession side takes 0.75 shots per 90. So the suite added a control with nothing learned, only a flat "shot +2.5, pass −1.9" dose on the same hook:

| Team | Goal difference per 90 (95%) | Against the control |
| --- | --- | --- |
| Shoot-more control | **+2.50** (+2.08 to +2.92), every seed | – |
| Pass value (02), 15 min | +0.52 per 15 | No better: +0.04 and −0.13 |
| Learned gaze (06), 15 min | +0.50 per 15 | Narrowly better on the possession side (+0.63), with about 110 more direct receptions |
| `best` (01 + 10 + 09 + 02 + 05) | **+4.58**, all 48 matches | Better by +2.1 on each side; about 55% of its gain is the dose |
| Best skills | +1.79 | Level on the possession side (+0.42, −0.28 to +1.11); behind on the pressing side (−1.83) |

So 02 is shooting volume. `best` is about half shooting volume. Best skills wins without any shooting push, but on the pressing side a plain shoot-more team still does better.

## 3. Finishing, the largest skill gain

[finishing/EVAL.md](finishing/EVAL.md)

The drill used 10,000 fresh chances per arm, with one forward against the game's keeper and the game's unlimited leg:

| Shooter | Direct goals per 100 chances | Difference (95%) |
| --- | ---: | --- |
| Hand-written | 10.96 | – |
| placeContact (09) | 18.27 | +7.3 (+6.6 to +8.0) |
| Finisher trained with the leg limit (07) | 18.97 | +8.0 (+7.1 to +8.9) |
| **Finisher trained without the limit (07)** | **25.58** | **+14.6 (+13.7 to +15.5)** |

- **Why it scores more.** The finisher puts the ball where the keeper isn't: the shot line passes 1.4 m from him instead of 0.68 m.
- **A chasing defender** cuts the gain to about a quarter.
- **Keeper robustness.** The gains hold against every keeper setting the engine offers. Those settings change only 1–6% of chances, though, and the keeper's positioning has no parameter.
- **Stacking.** placeContact on top of the unlimited finisher adds +1.1 (+0.3 to +1.9) in the drill. That is null in every keeper panel, and level in matches. On top of the legal-leg finisher it costs −5.3.
- **The 3v3 game.** The finisher is a small win there: +0.057 goal difference per game (+0.031 to +0.084) over 2,000 openings. With 07's own legal-leg setting it is +0.045 (+0.019 to +0.071), below the +0.08 the experiment reported.
- **The 11v11 matches** are in section 2.

## 4. The 3v3 Match Lab

[small/EVAL.md](small/EVAL.md)

256 fresh openings against five held-out teams, both sides. Goal difference per game against the hand-written team:

| Policy | Difference (95%) | Skill |
| --- | --- | --- |
| League champion (08) = 3v3 `best` | **+1.39** (+1.29 to +1.50) | Shoots from 13.7 m instead of 10.4 m |
| Shoot from anywhere (control) | +1.36 (+1.26 to +1.47) | – |
| Pass value (02) | **+0.53** | Shots 2.5 → 5.9 a game |
| Off-ball positions (05) | **+0.27** | Concedes 0.48 → 0.31 a game; stands 1.7 m higher |
| Learned gaze (06) | **+0.13** | Sees teammates less, not more |
| Look around (10) | +0.11, at the edge | Strikes with 1.9 of 2 teammates freshly seen, instead of 1.3 |
| Finisher (07), release timing (03), press or cover (04) | no clear difference | – |

- **Elo.** The league reproduces the showcase ladder: champion 1505 against 1545 before, every shared team within 60 Elo.
- **Against the control.** No learned team beats shoot-from-anywhere: the champion draws it (+0.03), and the others lose by 0.8 to 1.4.
- **What survives the control.** Only look-around's skill, fresh teammates when striking, and it does not turn into goals.
- **Exploit flag.** The champion's busiest player takes 75% of the team's contacts, which flags it as a possible exploit until someone watches it.

## 5. Is the code trustworthy?

[audit/AUDIT.md](audit/AUDIT.md)

- **Reproduction.** 4,134 committed final games and 44,000 drill chances from all ten studies reproduce exactly. They also reproduce with 1 worker or 2, on a repeat run, and through the arena or the CLI.
- **Physical limits.** Across 3.86 million player-ticks, learned and hand-written players share the same limits and never exceed them: speed, acceleration, turn, swing and gaze. 07's leg limit held on all 316 strikes.
- **Clean areas.** No seed leakage, correct paired statistics, and no policy reads more than its player's own belief.
- **Four medium findings:**
  - two cache bugs, fixed;
  - 04's 11v11 module changes play just by asking for a cover position, documented;
  - 07's strict exploit count differs from its report's wording, documented. Under the wording, the gains are one point smaller.
- **Several low findings fixed,** each with a test. Among them, the showcase total now separates 312,167 games from 942,902 drill chances.
- **Test status.** All suites pass: game (232), research (22), Python (6), the build, and both browser tests.

## Videos

All videos are rendered in the game's own 3D stage: skinned players, the stadium and the broadcast cameras. They live in `artifacts/rl-evals/videos/` in the main checkout and are not committed.

- **The reel:** `reel-16x9.mp4` and `reel-9x16.mp4`, 2:46. It leads with best skills and the learned finisher.
- **The clips:** 67 comparison clips, each the same seed twice, hand-written beside learned. Each is labelled best case, typical or failure by a registered rule. `artifacts/rl-evals/videos/INDEX.md` has the captions.
- **The shipped pages:** filmed frame by frame in `live/`.

To make them again:
```sh
node research/rl/media/hero-compare.mjs clip --clips research/rl/evals/eleven/clips.json --id eleven-best-skills-possession-best-case
node research/rl/media/live.mjs compare --page eleven --seed 1130200017 --left away=hand-written --right away=finisher-unlimited --from 636 --seconds 12 --out live.mp4
node research/rl/media/hero-compare.mjs reel --plan artifacts/rl-evals/videos/reel-plan.json --format 9x16 --out reel-9x16.mp4
```

## Caveats

- **The fixture is lopsided.** The pressing side wins the reference fixture 27–3 over 24 seeds.
- **The game's sides barely shoot,** so any policy that shoots more gains goals. Read every goal result next to the shoot-more control.
- **Finisher gains are against a soft opponent.** In the finishing matches the possession side takes 1.1 shots a match against 8.9, so conversion decides most games. Against a side that attacks back, the per-90 gain is likely smaller.
- **Shorter transfer runs.** Because the laptop slept during runs, transfer conditions 02 to 08 were judged on 15-minute openings, by an amendment registered before any of them was read.
- **Unexplained cost of shot placement.** 09 on the possession side concedes more (+0.67 per 90, +0.04 to +1.30), and nobody has found why yet.
- **Wider 3v3 intervals.** The 3v3 game counts were cut by a registered amendment, so its intervals are about twice as wide as planned.
