# Audit of the RL code

Group `audit`, seed sub-block 1,140,000,000 to 1,140,999,999. Expectations were registered first in [EVAL.md](EVAL.md) (2ff15a29).
The audit covers `research/rl/core`, `train`, `media` and `showcase`, and every experiment's module, evaluation and selection code (00 to 10).
It also covers the game's port in `src/learned` as far as it had landed: 02, 03, 04, 05, 06, 08 and the 07 finisher.
Three reviewers read the code in parallel: 01 to 04, then 00, 05, 06 and 08, then 07, 09, 10, `train` and `media`.
Every finding below was confirmed by a run or a test before it was listed.

## Summary

- **Every final we re-ran reproduces exactly.** That is 4,134 final games and 44,000 final drill chances across ten experiments, plus the reviewers' samples of 00 to 08. No registered final number moved, and no verdict changes.
- **The same game every way it can be run.** 1 worker against 2, a repeat run, the CLI against `arena.ts` and the drill server against in-process gave identical hashes for every frozen policy: 56 games and 60 drill chances.
- **No learned player exceeds a physical limit.** Over 3.86 million player-ticks, learned and hand-written players reach exactly the same motor, gaze and leg limits and never exceed them. No module can change the view cone or the peripheral.
- **Cost is negligible.** A learned decision costs 0.02 to 43 µs, under 0.1 ms in every case. 22 learned players at 20 Hz use under 0.3% of one core in Node, or under 1.5% with the game's portable network code. A whole 11v11 game runs at about 1/60 of real time on one core.
- **Four medium findings, none critical or high.**
  - The result cache missed a module's imports and data files. Fixed.
  - 04's 11v11 module changes play just by asking the support shape. Half of its 11v11 shot difference comes from that. Documented, and the game's port inherits it.
  - The media pipeline could film a stale recording under a new label. Fixed.
  - 07's strict exploit count is computed per arm, while its report says per chance. One secondary claim reverses. Documented.
- **Twelve fixes and four dated correction notes**, each with a test or a re-run. See [Fixes](#fixes).

## Findings

Severity: **medium** can make a published number or video wrong without any sign. **Low** is wrong but contained, or affects only training, tooling or documentation. **Info** is an observation with no wrong result.

| # | Severity | Where | What happens | Status |
| --- | --- | --- | --- | --- |
| F1 | medium | `core/pool.ts` `folder()` | The result cache key hashed only a module's own folder. Editing a file the module imports from elsewhere, or a data file it reads (08's `genes.json`, 03's `research/small-match/release/policy.ts`), served old results silently. Shown with a stale 1-0 against a fresh 0-0. No published effect: the finals reproduce, and 08's gene defaults never changed. | Fixed 9404e7fe |
| F2 | medium | `experiments/04-press-or-cover/choice.ts:117-119` with `src/eleven/decisions.ts` `support` | In 11v11 the module asks the squad's support shape whenever its nets choose cover. That call writes the player's private phase memory even when the player then chases. A control that only asks took 13 shots to the hand-written 8 (learned: 18), and 28 contact bursts to 20 (learned: 44). So about half of 04's 11v11 shot gain and a third of its extra bursts come from the side effect. All are nulls on four openings. 3v3 is unaffected. `src/learned/modules/press-or-cover.ts` copies the branch, so the game's 11v11 preset inherits it. | Documented 3635715e, frozen module kept |
| F3 | medium | `media/lib/pipeline.mjs` `findReplay`, `problemWith` | A clip whose spec, weights or module code changed, but kept its id, seed and window, reused the old recording. The mtime warning ignored weights and code, and a checkout silenced it. Shown: a "learned v1" recording filmed for a "learned v2" clip with no warning. | Fixed a7e9109a |
| F4 | medium | `experiments/07-finishing-vs-keeper/lab.py:299-300` | The strict count of the exploit audit drops an arm's own chances that have a contact burst. The report says the chance is thrown out for both players. Per chance: familiar +8.0 becomes +7.0 (+6.0 to +8.0), held-out +6.0 becomes +5.0 (+4.4 to +5.5). Unlimited on the legal leg against legal goes from a 1.5-point lead to level (+0.5, -0.5 to +1.5). Verdict unchanged. | Documented 0694bfb9 |
| F5 | low | `experiments/05-offball-mappo/reward.ts` | A goal was credited to every decision since the start of the episode, not since the previous goal. Training only. The frozen weights were not retrained, and no final number changes. | Fixed 73800b51 |
| F6 | low | `core/stats.ts` `summarize`, `verdict` | A single unit, or units that all agree, gives a zero-width interval, so `verdict` says "win" for n = 1 (`summarize([0.5])`), and for `[1, 1]` with sign test p = 0.5. Intervals use z, not t. 06's 11v11 verdicts at n = 8 still hold under t(7). The audit found no published win that rests on n ≤ 4. | Documented. Other groups should check `signP` and n |
| F7 | low | `experiments/01-coach-plan-es/lab.py` `key` | 01's own match cache was keyed by the job alone, with no source fingerprint. Resuming any 01 script after a change to `src/` would mix old and new matches. 01's final came through the fingerprinted core pool. | Fixed 3f0ebf4b |
| F8 | low | `showcase/build.mjs`, `media/compose.mjs` | The "1,255,069 games" total counted 942,902 drill chances of at most 8 s (07, 09) as games. It now reads 312,167 games and 942,902 drill chances. | Fixed 6cf6ffff |
| F9 | low | `experiments/09-shot-placement/matches.ts:62` | `!e.restart` never filtered anything, because strike events do not carry `restart`. Kickoffs and restart passes entered the pass aim error. The re-run changes only that: median 0.006 → 0.0057 rad with the option, 0.046 → 0.045 without. All 144 games reproduce. | Fixed c20a0ee6, re-run c8957f03 |
| F10 | low | `media/lib/pipeline.mjs` `segment`, `render-all.mjs` | The video key left out crf, `RL_MEDIA_LOSSLESS` and the results title that clips fall back to. | Fixed a7e9109a |
| F11 | low | `media/lib/specs.mjs` `verdictCheck` | It judged the headline by the normal interval alone. So it flagged a correct null and passed a wrong win. It only prints warnings. | Fixed a7e9109a |
| F12 | low | `train/es.py:90-96` | The history row is written before the state. A stop between the two writes repeats a generation on resume (rows 0, 1, 2, 2, 3, 4). No committed log has a duplicate. | Fixed ed4f3a88 |
| F13 | low | `experiments/07-finishing-vs-keeper/lab.py` `train --start` | `--start` kept the log but restarted from a fresh network, with no critic or optimiser state. All six logs run from update 0. | Refused with a message, ed4f3a88 |
| F14 | low | `train/es.py:21-24` `centered_ranks` | Ties get distinct ranks by position. With discrete fitness, a tied pair still moves the centre: 20 generations of constant fitness drift to [0.036, 0.006, -0.022]. It adds noise but is unbiased. | Documented. A fix would stop committed training logs replaying |
| F15 | low | `experiments/02-pass-choice-value/train_es.py`, `train_pg.py` | The scripts are fixed at 19 inputs, but rounds es1, es3 and pg ran with 16. So the report's Reproduce commands cannot replay those rounds. The frozen weights are committed and play the same. | Documented |
| F16 | low | `experiments/08-selfplay-league` | The registered removal rule was not applied to main-g020: 13.23 bursts a game against 8.17. The report discloses it. | Documented |
| F17 | low | `train/report.py` `panels_from_paired` | It writes panel totals, where 05 and 08 write per-game values under the same keys. | Documented |
| F18 | low | 07, 09, 10 `REPORT.md` | Commits cited as freeze proof (cca6c63, 834d434, ac3d53a, f91ddf6, 6f31a3ea) exist only under `refs/archive/*`, not in any branch's history. So "frozen before the final" cannot be checked from a clone. 09's text about its last commit switching the option on is stale (noted in c8957f03). | Documented |
| F19 | low | 07, 09, 10 `results.json` | Regenerating with the experiment's own script gives identical numbers, but drops hand-edited text: title, labels, `gamesLabel`. | Documented |
| F20 | low | 07 `lab.py:637-638`, `look.ts:88-89` | The transfer ablation stores goal totals (691, 871) under the unit "goal difference per game". The diagnostic on-target test ignores the ball radius, unlike 09's. No renderer reads either. | Documented |
| F21 | low | `core/seeds.ts`, `train/bridge.py` | The seed table does not list 09 or 10. They borrow 07's and 06's blocks, with no collisions. The parity test between Python and TypeScript seeds covers only 05. | Documented |
| F22 | low, docs | 03, 05, 06 | 03's `ppo-r1-config.json` says 10 iterations where 60 ran. 05's baseline spec was relabelled "Hand-written" after the final. 06's round-1 shaping of +0.5 per direct reception is not in its registered text. | Documented |
| F23 | info | `tsconfig.json` | `npm run build` type-checks `src`, `tests` and `assets` only. tsc over `research/rl` finds 21 type-level errors in 7 files, such as `Player` without `vx`/`vy` and `reduce` accumulators. None of them is a runtime error. | Documented |
| F24 | info | `core/spec.ts` `build` | Modules get `ctx.base.options` by reference, so a module could mutate shared options. None does. The hook whitelist keeps every module off the view cone and the peripheral. | Documented |
| F25 | info | `core/metrics.ts` | The burst comment says it counts once per burst start. The counter fires again whenever the window returns to four contacts. The rule is the same in every arm. | Documented |
| F26 | info | `core/pool.ts` | Cached results keep the original `ms`, so `cpuSeconds` counts cached games again. | Documented |
| F27 | info | `tests/browser.mjs` | The 3v3 browser test failed twice at load averages of 85 to 200: a 15 s wait timed out, then a page reload hit. It passed at load 13. This is test robustness, not a game bug. | Documented |
| F28 | info | `src/learned/mlp.ts` | The game's forward gives the same bits as research on every frozen network, and is 3.5 to 6 times slower because of the portable `tanh`. In absolute terms that is still microseconds. | Documented |

Checked and clean:
- **No seed leakage.** 07's final seeds were used once, after its freeze (`usage.jsonl` and commit times). Training, selection and final blocks are disjoint in every experiment, and 09 and 10 do not collide with the blocks they borrow.
- **Paired statistics.** Every experiment clusters by opening or chance, and averages both sides or conditions before the interval. The 06 11v11 verdicts hold under t(7).
- **No private-information leak.**
  - 05's critic (34→64→64→1) is used only in training. The actor (36→32→32→2) reads the private belief. Plain and training-style jobs give identical events, and the frozen weights hash e0e1a86d.
  - 06's gaze stays within 105° and 20° per tick.
  - 07's observation is private. It reads `Sight` only for the forward's own boot swing.
  - 08's `touchline` is read only by the coach.
  - 10's `lookAround` reads only the belief.
- **No metric drift between arms.** Direct receptions, contact bursts and concentrated contacts use the same code for every arm (F25).
- **No worker-count dependence.** See [Reproduction](#reproduction).
- **Trainers.**
  - PPO's GAE stops at episode ends and at the end of the batch.
  - The time-scaled gamma is right.
  - The Gaussian log-probability matches `mlp.ts`.
  - ES antithetic pairs and the CEM elite mean are right.
  - The RNG state is saved every generation.
- **The game port.** `src/learned` 02 to 06 and 08 match their research modules line for line, apart from comments, import paths and evaluation-only heads. The forward gives the same bits.

## Fixes

Each fix is minimal and has a test, or a re-run when it changes a published figure.
The tests are in [audit.test.ts](audit.test.ts) and [test_audit.py](test_audit.py). Each one fails without its fix.

| Commit | Fix | Test or re-run | Published numbers |
| --- | --- | --- | --- |
| 9404e7fe | Cache key follows each module's relative imports and data files | `audit.test.ts`: 08 includes `genes.json`, 03 includes `release/policy.ts`, 05 includes no shared sources | none |
| 73800b51 | 05 reward: credit a goal only to decisions since the previous goal | `audit.test.ts`: synthetic frames, rewards [0, 1] | none (training only) |
| 3f0ebf4b | 01 `lab.py` cache key includes the simulator sources | `test_audit.py` | none |
| a7e9109a | Media: a recording carries a hash of its inputs and is refused when they change; crf, lossless and title fallback go in the video key; `verdictCheck` uses both intervals | `audit.test.ts`: record a 1 s clip, edit its spec, expect refusal; verdict rule | none |
| 6cf6ffff | Showcase totals count drill chances apart from games | `build.mjs --check` | SHOWCASE total: "1,255,069 games" → "312,167 games and 942,902 drill chances", with a dated note |
| ed4f3a88 | `es.py` drops log rows past the saved generation on resume; 07 `--start` refuses | `test_audit.py`: orphan row, resume, expect 0 to 4 | none |
| c20a0ee6, c8957f03 | 09 `matches.ts` restart kicks out of pass aim error | 144 final games re-played | pass aim error only, with a dated note |
| 0694bfb9 | 07 strict count described as per arm | [drills.ts](drills.ts), 44,000 chances | see F4, with a dated note |
| 3635715e | 04 side effect documented | [query-only.ts](query-only.ts), [ablation-04.json](ablation-04.json) | see F2, with a dated note |

Old against new, for every published figure the audit changed:

| Report | Figure | Old | New |
| --- | --- | --- | --- |
| SHOWCASE totals | games | 1,255,069 games | 312,167 games and 942,902 drill chances |
| 07 | strict count, legal minus ordinary, familiar | +8.0 (+6.9 to +9.1), per arm | +7.0 (+6.0 to +8.0) as worded, per chance |
| 07 | strict count, held-out pooled | +6.0 (+5.4 to +6.7) | +5.0 (+4.4 to +5.5) |
| 07 | strict count, legal minus unlimited on the legal leg | -1.5 (-2.7 to -0.3), a loss | +0.5 (-0.5 to +1.5), a null |
| 09 | 11v11 pass aim error, median, on / off | 0.006 / 0.046 rad (2,813 / 2,874 passes) | 0.0057 / 0.045 rad (2,713 / 2,785) |
| 04 | 11v11 extra shots attributable to the cover choice | 18 to 8 | 18 to 13 against the control that asks and always chases |

## Reproduction

Final games were re-played from the frozen specs at this checkout, with one worker and no cache, and compared with each experiment's log.
Where an experiment logs only aggregates, a match means every measure and flag total of the panel is equal.
Scripts: [repro.ts](repro.ts) ([repro.json](repro.json)), [drills.ts](drills.ts) ([drills.json](drills.json)), [ablation-04.json](ablation-04.json), [matches-09-11v11-final.json](matches-09-11v11-final.json).

| Experiment | Replayed | Compared by | Games | Reproduced |
| --- | --- | --- | ---: | ---: |
| 01 coach plan | 6 sampled final games, both opponents | each game: score, shots, coach changes | 6 | 6 (100%) |
| 02 pass value | final panel against compact | panel totals | 1,024 | 1,024 (100%) |
| 03 release timing | final panel against compact | panel totals | 384 | 384 (100%) |
| 04 press or cover | 11v11 transfer openings | pooled and panel totals | 16 | 16 (100%) |
| 05 off-ball | final panel against compact | per-game means to 4 decimals | 1,280 | 1,280 (100%) |
| 06 learned gaze | 3v3 final panel | panel totals | 768 | 768 (100%) |
| 07 finisher | familiar final, 3 arms; held-out, 2 arms × 3 conditions | totals, paired deltas, first 8 gained and lost seeds | 36,000 chances | 36,000 (100%) |
| 08 league | final head-to-head against the hand-written team | panel totals | 256 | 256 (100%) |
| 09 placed contact | legal familiar drill, 2 arms; 11v11 match check | drill totals and seed lists; every match count | 8,000 chances, 144 games | all (100%) |
| 10 scan rule | final panel, 16 openings × 2 opponents × 2 sides × 2 arms | pooled and panel totals | 128 | 128 (100%) |

The reviewers also reproduced exactly:
- 00: all 160 validation panel games.
- 01: 2 logged final games and the pooled interval.
- 02: 12 goal-time lists on validation seeds.
- 04: 35 windows on three final seeds under all 13 arms, and the usual and held-out deltas.
- 05: 3 named final games and all 192 validation head-to-head games.
- 06: 3 named final games.
- 08: 2 seeds.

03 and 10 log no per-game finals, and neither do 05, 06 or 08. So a single game can be checked only against a whole panel.

Run five ways ([determinism.ts](determinism.ts), [determinism.json](determinism.json)): pool with 1 worker, pool with 2 workers, 1 worker again, `arena.ts` directly, and `cli.ts play` in a fresh process. Seeds 1,140,200,000 to 003, 11v11 at 90 s.

| Policy | Format | Games | Hash (all five runs) |
| --- | --- | ---: | --- |
| 01 evolved plan | 11v11 | 2 | `1661134dc0b45b7c` |
| 02 pass value | 3v3 | 8 | `c77d1c02a867f033` |
| 03 release timing | 3v3 | 8 | `a9688c171057389d` |
| 04 press or cover | 3v3 | 8 | `0566dd6f0513ae21` |
| 05 off-ball | 3v3 | 8 | `b04d0c9e8fb2bc50` |
| 06 learned gaze | 3v3 | 8 | `7ed7267a893e270e` |
| 06 learned gaze | 11v11 | 2 | `4103968cceb1844b` |
| 08 league champion | 3v3 | 8 | `0f610e5458ac4332` |
| 09 placed contact | 11v11 | 2 | `02b675951fc31ba5` |
| 10 look around | 11v11 | 2 | `521dc1dfffe211d3` |
| 07 hand-written forward | drill (in process, again, server) | 20 chances | `03161a9f9e36c1ca` |
| 07 learned forward | drill | 20 chances | `e822295c8d02575e` |
| 09 placed contact | drill | 20 chances | `6ea9b1e57f5d5e70` |

## Physical invariants

[invariants.ts](invariants.ts) ([invariants.json](invariants.json)) checks every player-tick against the engine's own limits: speed 6 m/s, 0.3 rad of turn and 0.45 m/s of speed change per tick (9 m/s²), boot swing 12 m/s rising or falling at most 3 m/s per tick, gaze 20° per tick and 105° from the torso. During contact a push may exceed the free acceleration, so contact ticks are reported apart. Opponents are the hand-written team in 3v3 and the intensity team in 11v11. There were 20 one-minute 3v3 games and two 300 s 11v11 games per arm, plus 100 drill chances per 07 forward with the leg limit on. That is 3,861,829 player-ticks. The commit a2c5060b says "about 4.8 million"; this count is the correct one.

| Arm | Format | Learned player-ticks | Speed (m/s) | Turn per tick (rad) | Free accel (m/s²) | Contact accel (m/s²) | Swing (m/s) | Swing change per tick | Gaze step (rad) | Gaze offset (rad) | Exceedances |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hand-written | 3v3 | 72,000 | 6 | 0.3 | 9 | 76.7 | 12 | 3 / 3 | 0.3 | 0 | 0 |
| hand-written, track ball | 3v3 | 72,000 | 6 | 0.3 | 9 | 64.9 | 12 | 3 / 3 | 0.349 | 1.833 | 0 |
| 02 pass value | 3v3 | 72,000 | 6 | 0.3 | 9 | 67.1 | 12 | 3 / 3 | 0.3 | 0 | 0 |
| 03 release timing | 3v3 | 72,000 | 6 | 0.3 | 9 | 64.8 | 12 | 3 / 3 | 0.3 | 0 | 0 |
| 04 press or cover | 3v3 | 72,000 | 6 | 0.3 | 9 | 76.7 | 12 | 3 / 3 | 0.3 | 0 | 0 |
| 05 off-ball | 3v3 | 72,000 | 6 | 0.3 | 9 | 68.1 | 12 | 3 / 3 | 0.3 | 0 | 0 |
| 06 learned gaze | 3v3 | 72,000 | 6 | 0.3 | 9 | 68.9 | 12 | 3 / 3 | 0.349 | 1.833 | 0 |
| 08 league champion | 3v3 | 72,000 | 6 | 0.3 | 9 | 75.5 | 12 | 3 / 3 | 0.3 | 0 | 0 |
| 09 placed contact | 3v3 | 72,000 | 6 | 0.3 | 9 | 76.7 | 12 | 3 / 3 | 0.3 | 0 | 0 |
| 10 look around | 3v3 | 72,000 | 6 | 0.3 | 9 | 77.6 | 12 | 3 / 3 | 0.349 | 1.833 | 0 |
| hand-written | 11v11 | 132,000 | 6 | 0.3 | 9 | 97.3 | 11 | 3 / 3 | 0.349 | 1.833 | 0 |
| 01 evolved plan | 11v11 | 132,000 | 6 | 0.3 | 9 | 78.2 | 11 | 3 / 3 | 0.349 | 1.833 | 0 |
| 03 release timing | 11v11 | 132,000 | 6 | 0.3 | 9 | 97.3 | 11 | 3 / 3 | 0.349 | 1.833 | 0 |
| 04 press or cover | 11v11 | 132,000 | 6 | 0.3 | 9 | 102.8 | 11 | 3 / 3 | 0.349 | 1.833 | 0 |
| 05 off-ball | 11v11 | 132,000 | 6 | 0.3 | 9 | 113.1 | 11 | 3 / 3 | 0.349 | 1.833 | 0 |
| 06 learned gaze | 11v11 | 132,000 | 6 | 0.3 | 9 | 92.8 | 12 | 3 / 3 | 0.349 | 1.833 | 0 |
| 08 league DNA | 11v11 | 132,000 | 6 | 0.3 | 9 | 78.2 | 11 | 3 / 3 | 0.349 | 1.833 | 0 |
| 09 placed contact | 11v11 | 132,000 | 6 | 0.3 | 9 | 99.4 | 11 | 3 / 3 | 0.349 | 1.833 | 0 |
| 10 look around | 11v11 | 132,000 | 6 | 0.3 | 9 | 113.9 | 11 | 3 / 3 | 0.349 | 1.833 | 0 |
| 07 hand-written forward | drill | 9,129 | 6 | 0.3 | 9 | 62.9 | 11.1 | 3 / 3 | | | 0 |
| 07 learned forward | drill | 9,886 | 6 | 0.3 | 9 | 67.9 | 12 | 3 / 3 | | | 0 |

- **Every limit is reached exactly and never exceeded,** by the learned and the hand-written players alike. Arms with a torso-locked gaze turn their gaze with the body (0.3 rad per tick, no offset).
- **No module requests a swing above 12 m/s.** Contact accelerations of 63 to 114 m/s² appear in every arm, the hand-written ones included.
- **The leg limit holds.** 07's leg limit is one motor wrapper applied to every player. Its budget is 7.557 m/s of boot speed relative to the runner, and 187 of 187 hand-written strikes and 129 of 129 learned strikes stayed within it. Goals: 6 and 18 of 100.
- **Sensing is the same.** The only differences between arms are the declared hooks, plus `lookAround` for 10 and `placeContact` for 09. The view cone, peripheral, sighting delays and contact physics are the same code with the same parameters.

## Performance

[perf.ts](perf.ts) ([perf.json](perf.json)) times each frozen hook policy in Node 22.21.1. Each 3v3 policy played 8 one-minute games and each 11v11 policy one 120 s game, on seeds 1,140,300,000 and 1,140,310,000. Hook time is the fastest of three runs. Every timed run was identical to its untimed run. The laptop was shared at load averages of 85 to 200, so these are upper bounds.

| Policy | Format | Networks | Parameters | Weights (JSON) | Forward, research (µs) | Forward, game port (µs) | Hook calls per player-tick | Learned µs per hook call | Learned µs per player-tick | Share of a core, 22 players at 20 Hz |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 02 pass value | 3v3 | 16-1 | 17 | 204 B | 0.02 | 0.02 | 0.25 | 1.0 | 0.25 | 0.011% |
| 03 release timing | 3v3 | 39-24-3 | 1,035 | 21 KB | 1.6 | 7.1 | 0.008 | 26.8 | 0.22 | 0.010% |
| 04 press or cover | 3v3 | 5 × 39-16-1 | 3,285 | 68 KB | 1.1-1.7 | 5.0-6.3 | 0.27 | 1.5 | 0.40 | 0.018% |
| 05 off-ball | 3v3 | 36-32-32-2 | 2,306 | 48 KB | 5.3 | 25.8 | 0.66 | 1.6 | 1.05 | 0.046% |
| 06 learned gaze | 3v3 | 29-32-7 | 1,191 | 25 KB | 2.1 | 8.7 | 1 | 1.1 | 1.14 | 0.050% |
| 08 league champion | 3v3 | genes | 0 | 171 B | | | 0.87 | 6.1 | 5.30 | 0.233% |
| 03 release timing | 11v11 | 39-24-3 | 1,035 | 21 KB | 1.8 | 7.1 | 0.002 | 42.6 | 0.08 | 0.004% |
| 04 press or cover | 11v11 | 5 × 39-16-1 | 3,285 | 68 KB | 1.2-1.6 | 4.2-5.2 | 0.088 | 10.9 | 0.96 | 0.042% |
| 05 off-ball | 11v11 | 36-32-32-2 | 2,306 | 48 KB | 4.5 | 21.0 | 0.87 | 2.3 | 1.97 | 0.087% |
| 06 learned gaze | 11v11 | 29-32-7 | 1,191 | 25 KB | 1.9 | 12.0 | 1 | 2.4 | 2.40 | 0.106% |
| 08 league DNA | 11v11 | genes | 0 | 145 B | | | 0.09 | 0.28 | 0.03 | 0.001% |
| 07 finisher | network only | 37-64-64-4 | 6,852 | | 11.3 | 48.3 | two forwards every 4 ticks, shooter only | | | |

- **Per decision.** The slowest hook call is 43 µs (03 in 11v11, on 0.2% of player-ticks). That is well under the registered 0.1 ms.
- **Stacked.** All five 11v11 modules together cost about 5.4 µs per player-tick, or 0.24% of one core for 22 players at 20 Hz. At the game port's 3.5 to 6 times slower forward, that stays under 1.5%. 07's finisher on every one of 22 players would be about 1%.
- **The whole match.** A whole 11v11 game costs 740 to 1,040 ms of CPU per simulated minute, 1.2% to 1.7% of real time on one core. The learned overhead per minute, -121 to +139 ms, is inside the noise of one game on a loaded machine. 3v3 costs 93 to 106 ms per simulated minute, with overheads of -5 to +5 ms.
- **Verdict: a learned 11v11 team can run in real time in a browser worker.** No batching is needed. These are Node numbers, but Chrome runs the same V8, and the game's port was used for the forward timings.

## Game port

`src/learned` landed during the audit: 02, 03, 04, 05, 06 and 08 modules, the 07 finisher, and stacked presets from evals-eleven.
- 02 `pass-value`, 03 `release-timing` and 04 `press-or-cover` are the research modules line for line, apart from comments, import paths and the portable trig. 04's port keeps the 11v11 side effect in F2, which is right for parity but means the game's 11v11 preset changes play when it only asks.
- 05 `offball` and 06 `gaze` differ from research only where research samples or records. The game plays the Gaussian mean (`mean + std * 0`) and the masked argmax, which is what research does with exploration off.
- 08 `team-dna` ports the fixed-style path. Its gene table is copied from `genes.json`, and `tests/learned.test.ts` fails if the two drift. The in-match style picker (coach) is not ported.
- `mlp.ts` gives the same bits as `research/rl/core/mlp.ts` on 2,000 varied inputs for every frozen network (`gameForwardSameBits` in perf.json).
- The parity group (`research/rl/evals/parity`) checks game against research event hashes per preset, so the audit did not repeat that.
- `npm test`, `npm run build` and both browser tests pass with the port in place.

## Test status

At 32ca2853, on the audited branch:

| Suite | Result |
| --- | --- |
| `npm test` | 232 / 232 pass |
| `node --test research/rl/core/*.test.ts` | 8 / 8 pass |
| every `*.test.ts` under `research/rl` (core, audit, 03, 07, 09) | 22 / 22 pass |
| `python3 -m unittest research/rl/train/test_train.py research/rl/evals/audit/test_audit.py` | 6 / 6 pass |
| `npm run build` | passes (tsc and vite; chunk-size warning only) |
| `node research/rl/showcase/build.mjs --check` | passes |
| `npm run test:eleven` (Chrome) | passes: seed 20261220 matches Node through tick 599 |
| `npm run test:browser` (Chrome) | passes at load 13; two earlier runs at load 85 to 200 timed out (F27) |
| tsc over `research/rl` (not part of any suite) | 21 type-level errors in 7 files (F23), none at runtime |

## Not covered

- **Per-game finals** of 03, 05, 06, 08 and 10 cannot be checked one by one, because only aggregates are logged. Logging per-seed paired differences would fix that for future experiments.
- **04's 3v3 final panel** was not re-run by the audit. Review A re-played 35 windows of it under all 13 arms and recomputed both deltas from the committed rows.
- **The game port** was reviewed module by module, and the forward's bits were checked. Game-against-research event hashes per preset are the parity group's check. The stacked presets were not reviewed.
- **Browser timing** comes from Node's V8 and the game's own forward. Nobody timed the code in a Chrome worker.

## Run cost

About 4,900 games and 44,800 drill chances, all on seeds in the audit block or on the experiments' own final seeds as labelled checks. Roughly 1.6 CPU hours, mostly the 10 and 09 11v11 replays and the 3v3 panels.
