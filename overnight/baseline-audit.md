## 1. Verdict

The reviewed build finishes a 90-minute match, but the possession side got no shot in three of six baseline games (matches.csv).
The most consequential imbalance starts well before finishing, with 21 visits within 20 m of goal against 126 and a reversal to 119 against 6 after swapping plans (zones.txt).
Even away from the ball, runners changed course by at least 60 degrees in 28.3% of selected two-second windows versus 0.17% in two tracking references (totals.txt).
A missed sighting can change who gets the ball, yet a closing boot can miss contact because the solver uses a different speed to judge the impact (B.md, F.md).
The browser humanoid walks and the saved recovery results withstand recounting, while the live match still uses a single effective boot and recreates player controllers at halftime (walking.log, research_check.txt, src/eleven/match.ts:99-145).

## 2. What I ran

I used [review/physical-player at fa0d8af952a83b95c6d4e3617247448be6d6aa90](https://github.com/tony-ng-vn/Footbal-Manager/tree/fa0d8af952a83b95c6d4e3617247448be6d6aa90).
I checked the remote twice, exported that commit to an isolated scratch directory with git archive, and ran from the export on macOS arm64.
I left the existing local branch review/opus-5.6 and its untracked .entire/ alone.
No checkout change, commit, PR, push or publication was made.
I ran locally and used previously saved research data, including Cloud exports.
I did not resume Droid, rerun its entire job or start a new paid cloud job.

[commands.md](commands.md) is the shell transcript, including exploratory checks, setup, scratch programs, unsuccessful attempts, retries and web query parameters.
Each critic supplied a separate command record in [A.md](A.md), [B.md](B.md), [C.md](C.md), [D.md](D.md), [E.md](E.md), [F.md](F.md), [G.md](G.md) and [attack.md](attack.md).
Source paths are relative to the pinned tree, evidence paths are relative to this report.
The report takes precedence where I correct or narrow a critic's interpretation.
The scratch programs are audit instruments.
The evidence directory includes the source export, with generated dependencies and build outputs omitted.
Extract raw.zip beside this report to restore the runs and frames directories used by the scripts.
Original absolute paths in commands describe the scratch location at execution time.
Some inputs live outside the archive, as recorded in the transcript and [sourcecheck.txt](sourcecheck.txt).

| Check | Result | Evidence |
|---|---|---|
| Commands 1-2, npm ci --no-audit --no-fund, npm run build, npm test | Node 26.15.0, npm 11.21.3. Install and build passed with a bundle size warning. 220 passed, 0 failed, 0 skipped. | install.log, build.log, tests.log |
| 6 and 62, node ../sample.mjs and node ../lever.mjs | 30 full games, six paired seeds and five conditions. All reached 108000 at 20 Hz. | fixtures.log, lever.log, matches.csv |
| 14 and 52, node tools/play-match.ts --seed 83167 | Node 26 and 24.13.0 both yielded 9703 events, score 2-1 and 58 coach changes. Ordered event, final and coach hashes start c67b732c, ce37d34d and a670882f. | stock.json, stock24.json, A-match.txt |
| 10, 14 and 37, npm run test:eleven -- --full --seed=83167, npm run test:browser, npm run test:body | First 11v11 run failed stale inspection at tests/eleven-browser.mjs:285. Chrome GPU rerun matched Node through full time. Other two passed. | browser.log, metal.log, browser-tests.log, body.log |
| 10 and 16-18, Playwright capture and ffmpeg | 264 frames at 1280 by 720 across Wide, Broadcast, Tactical and Touchline plus real reference frames. | camera.log, frames/, paired.jpg, finish.jpg |
| 31, 35, 37-39, 52-54, 66, 104-106, lab tests and study recounts | Five lab browser checks and five simulation-engine tests passed. Frozen timing and projected-student replay failed. | labs.log, simtests.log, replay24.log, project24.log, research_check.txt, planner.txt |
| 82, 92-93, range, shot zones and sensitivity | Different stopping distances in lab and match, attack gap survives grouping changes. | range.txt, zones.txt, sensitivity.txt |

The two stock runs took 75.84 and 36.01 seconds and reported peaks of 194 and 314 MiB respectively.
Other work ran concurrently, so these are observations under different loads, unsuitable for comparing Node versions.
The full viewer test samples speeds and compares recorded output with the headless run (tests/eleven-browser.mjs:65-82,457-483).
I did not sit through two independent 90-minute viewings or verify Firefox, Safari, every intermediate frame, 22 humanoids at speed, production GPU memory or live pacing.
I ran the reference games and captured frames before relying on the requested project documentation.
I knew the earlier reviewers' hypotheses, so the audit as a whole could not be blind.

### Six new reference matches

Each pair is home then away.
Pass and shot counts are physical strikes bearing those action labels.
Possession here is the last touching side during non-restart frames, using 20 Hz samples and resetting at the interval.
It includes loose travel and is distinct from the diagnostic for sustained close control.
Live is minutes whose sampled frame lacked a restart flag, not an official ball-in-play statistic.
Restarts are kickoffs, kick-ins, corners, goal kicks, then indirect kicks.
Height is the largest sampled bottom clearance in metres, not centre height or a guaranteed continuous maximum (src/physics/types.ts:1-5).

| Seed | Score | Events | Shots | Passes | Last touch % | Live | Restarts | Height |
|---|---|---:|---|---|---|---:|---|---:|
| 83167 | 2-1 | 9703 | 3-5 | 580-495 | 49.7/50.3 | 88.38 | 5/15/0/5/4 | .176 |
| 2201 | 0-0 | 10261 | 0-10 | 619-481 | 51.4/48.6 | 89.64 | 2/7/0/2/0 | .181 |
| 2202 | 1-0 | 9828 | 2-6 | 580-493 | 51.4/48.6 | 88.91 | 3/16/1/2/2 | .200 |
| 2203 | 0-5 | 10336 | 0-15 | 645-468 | 50.5/49.5 | 88.37 | 7/12/1/3/1 | .211 |
| 2204 | 0-2 | 10177 | 1-8 | 559-497 | 47.3/52.7 | 88.88 | 4/9/0/4/3 | .190 |
| 2205 | 0-2 | 9963 | 0-12 | 581-468 | 46.8/53.2 | 88.59 | 4/9/4/1/1 | .272 |

The longest baseline stretch with displacement under 0.5 mm per consecutive live sample was 2.75 s in 2204.
No permanent stall reproduced.
In 83167 the longest restart lasted 11.7 s, ending at 2415.15 s (stock.json).
Close control occupied 20.37% of the pooled non-restart frames (totals.txt).
That timer needs a prior touch, proximity and low relative speed (src/small-match/engine.ts:258-275).
It does not measure possession share.
The 29 passive contact records in 99 ms ending at 4174.125 s on 2201 describe repeated solver contacts, not 29 player decisions (A.md lines 39-42).

### Paired comparisons

All six seeds ran in every row.
The rosters stayed in their original slots and the coaches could adapt.
The whole-plan swap includes roles and starting anchors (src/eleven/formation.ts:22-38).
The end flip changes the starting direction, not the player iteration order.
The last two rows change only one home input from the reference setting (src/eleven/coaching.ts:29-66).
These are exploratory tests of one fixture, not independent samples of 30 different team matchups.

| Condition | Shots | Goals | Powered strikes in final third | Near-goal visits | Home leads shots |
|---|---|---|---|---|---|
| Original | 6-56 | 3-10 | 1462-3923 | 21-126 | 0/6 |
| Plans exchanged | 59-1 | 7-0 | 4483-1021 | 119-6 | 6/6 |
| Ends reversed | 3-50 | 1-3 | 1132-4326 | 13-93 | 0/6 |
| Home press .64 to .86 | 8-32 | 0-4 | 1824-3072 | 24-67 | 1/6 |
| Home directness .32 to .65 | 9-40 | 3-5 | 2153-3402 | 31-73 | 0/6 |

I specified four strict home shot leads in six as the single-setting reversal threshold in plan.txt before those twelve runs.
I chose the near-goal measure after examining shots.
A visit starts with a control or strike within 20 m of the attacked goal centre.
Group consecutive qualifying events for that team up to five seconds apart, splitting on a qualifying event for the other side, a control or strike outside, a whistle, exit, goal or restart.
Passive touches do not start or terminate this proxy.
It is neither an expected goal nor necessarily a possession.
At 15 and 25 m the baseline counts are 5-46 and 42-233 and swaps give 45-2 and 232-19.
Using only 2 s between events at 20 m gives 23-150 and 133-7 (zones.py, sensitivity.py).
The disparity therefore appears in approach play even without assuming equivalent finishing.

I separately retallied 46 inherited games, including 83167, using the previous review's play and keeper logs (aggregate.py, aggregate.txt lines 32-36).
Those 46 match summaries agreed with the corresponding keeper files on scores and shots.
They yielded 486 shots, 57 goals, 13 goalless draws, 53 corners and 577 kick-ins.
Only 83167 was also freshly reproduced from that cohort.
I excluded the inherited tactical totals from the paired test because the old seed sets differ and the old variant log repeats some rows (D.md lines 50-55).

## 3. Claims vs. evidence

The statuses apply to the narrow wording in the first column.
VERIFIED can mean a repeated run, a traced call path or a recalculated table as specified in the evidence column.
A saved-table check does not validate its generator or its labels against physical reality.
The three contradictions below are references to one broken reproducibility path.
Design goals and requested tests are identified as such.
[claims.csv](claims.csv) is the adjudication ledger.
[source-lines.csv](source-lines.csv) indexes 11605 non-fenced source lines from the five named documents and 196 research Markdown files, including historical results, tables and plans.
It preserves the original wording to make omissions checkable.
Unadjudicated empirical statements remain UNVERIFIED.
The index is not a claim that every historical study was individually replicated or every sentence manually classified.

| Claim | Source file | Status | Evidence |
|---|---|---|---|
| Two autonomous sides finish a full match and expose player decisions | README.md:3-5 | VERIFIED | matches.csv rows 2-31, metal.log and B.md lines 7-16. Attribution to historical clubs is separate. |
| The two plans reproduce those particular historical sides | README.md:4 | UNVERIFIED | The text claims inspiration only. D.md lines 9-35 supports role differences, with no season-level identification test. |
| The opening seed gives chances to both teams | README.md:17-18 | VERIFIED | 83167 had 3 and 5 shots. Three of the other five baselines gave the home side none. |
| Pause, camera, replay and individual inspection work in the tested browser | README.md:19-21 | VERIFIED | metal.log, tests/eleven-browser.mjs:65-135,198-266. See the separate seek failure. The existence of a replay button does not establish every shortcut on every platform. |
| The halves reverse direction and keepers use feet, touchlines use kicks, fouls and cards are outside scope | README.md:22-23 | VERIFIED | src/eleven/match.ts:106-145, rules/boundary.ts:13-16, rules/contact.ts:154-172, stock.json and A.md. Rules paths here are under src/small-match. |
| The default pilot can be replayed from this tree | README.md:34-42 | CONTRADICTED | timing.log and replay24.log abort at the physics fingerprint check. Training from scratch was not tested. |
| The 2v1 examples end home-7, away-3, loose | README.md:57-68 | VERIFIED | Command 31, seed 482917, defender Y of 8, 5, 7 m respectively. |
| The 2v1 drill uses a single effective boot, free ball, separate control diagnostic | README.md:70-72 | VERIFIED | src/possession.ts, tests/possession.test.ts:28 and browser-tests.log. This says nothing about realism of the diagnostic. |
| The timing and defender readers generalize as measured in those drills | README.md:76-78 | UNVERIFIED | browser-tests.log renders timing-best. It does not repeat the training study or show a match benefit. |
| Wide and small demonstration layouts and inspection render | README.md:80-105 | VERIFIED | browser-tests.log reports full, moved, cover, small, inspect and portrait. M1a only. |
| Ball Lab has a separate point strike with spin, flight and provisional turf | README.md:106-118 | VERIFIED | src/physics/strike.ts:23-67, motion.ts:7-12,51-106 and range.txt. Coefficients have no independent turf calibration here. |
| Body Lab movement, kick and four recordings work in the tested viewer | README.md:120-125 | VERIFIED | body.log, tests/body-browser.mjs. It does not exercise match contact. |
| Same inputs give the same event stream and final frame on the examined paths | AGENTS.md:20-21 | VERIFIED | stock.json, stock24.json, metal.log and A-match.txt. Scoped to seed 83167. Six plans exchanged independently of roster data. |
| Private observation, request, contact and playback are separate stages | AGENTS.md:23-24 | VERIFIED | B.md lines 8-45, F.md lines 8-26. A different observation changed the subsequent ball. All three goals in A.md crossed at absolute x = 52.61. |
| Physical parity of all learned and conventional controllers on held-out cases | AGENTS.md:25 | UNVERIFIED | This is a requirement. Recounting search rows and running a browser policy cannot establish parity across all studies. |
| M1a scripted preview and M1b one-possession prototype are present | docs/ROADMAP.md:41-42 | VERIFIED | browser-tests.log and command 31. |
| M1c has live play with unresolved close-contact issues | docs/ROADMAP.md:43 | VERIFIED | trace.log and closing.log, seed 42. Historical 64-game cohort treated separately. |
| All M1 observer and presentation criteria are met | docs/ROADMAP.md:44-44 | UNVERIFIED | The roadmap calls this a goal. No continuous human viewing study, full memory profile or second full wall-clock playback. |
| Live management, season and career are future work | docs/ROADMAP.md:45-47 | VERIFIED | src/eleven/worker.ts:5-13, match.ts:99-145 and eleven.html expose a fixture and replay flow. No season transition or manager command receiver in that flow. |
| Change a plan, attribute an observation and expose physical execution | docs/ROADMAP.md:56-60 | VERIFIED | rollup.txt and B.md for actual changes. Credibility to a spectator remains open. |
| Real-time load, peak memory, startup, plant drift and normal-speed action review are sufficient | docs/ROADMAP.md:61-63 | UNVERIFIED | These are requested measures. stock.json measures headless resource use. The direct seeks in camera.log do not yield live frame rates. |
| Viewing controls do not alter the simulated result | docs/observer.md:3-3 | VERIFIED | metal.log compared with Node through 108000 after playback changes. This is a single browser and seed check. |
| The specific controlled cover comparison and a full continuous observer assessment | docs/observer.md:7-20 | UNVERIFIED | Prescribed checks. I used a single-sighting perturbation and sampled frames. I did not repeat that exact cover intervention or watch 90 real minutes. |
| 20 Hz private decisions with delayed gaze, 120 Hz execution | docs/HANDOFF.md:76-83 | VERIFIED | src/small-match/engine.ts:101-161 and player.ts:451-475,494-500. B-delay.mjs and B-memory.mjs actually perturb input. |
| 3v3 play and watch share the engine, a frame is insufficient to resume | docs/HANDOFF.md:84-88 | VERIFIED | src/small-match/index.ts:11-14, engine.ts:281-288 and src/eleven/recording.ts:174-198. A stored frame lacks controller memory. |
| Replay estimates a contacting side and samples the rig without writing to live simulation | docs/HANDOFF.md:89-92 | VERIFIED | src/body/contacts.ts:149-183, src/eleven-view/presentation.ts:25-31,89-91, metal.log. |
| Lab controllers are separate and transfer needs testing | docs/HANDOFF.md:95-98 | VERIFIED | Body Lab uses src/body/session.ts:49 and controller.ts:207-216. The match path in F.md uses the shared small-match motor. |
| The two coaches observe at one-second opportunities with evidence and cooldown | docs/HANDOFF.md:110-114 | VERIFIED | src/eleven/match.ts:47-91,120-129, coaching.ts:108-145, runs/83167-base-changes.json. The two coaches made 44 and 14 changes. |
| Private tracks, attention and run estimates can change decisions | docs/HANDOFF.md:115-126 | VERIFIED | B.md lines 7-62. One missed runner changed the next receiver. An earlier stop shortened aim 0.424 m. |
| Shot targets use an opening margin and a 0.10 rad allowance | docs/HANDOFF.md:127-129 | VERIFIED | src/small-match/player.ts:259-275. The historical calibration is a separate claim. |
| 0.10 rad is the 95th percentile for the 1340-shot sample | docs/HANDOFF.md:128-128 | UNVERIFIED | I did not repeat that calibration. The sampled 11v11 shot locations in zones.txt do not measure aim error. |
| Receiver and carrier can request different looks with a common gaze constraint | docs/HANDOFF.md:130-132 | VERIFIED | src/eleven/decisions.ts:612-617, src/small-match/player.ts:451-475 and B.md. Readability of a glance in Wide is unverified. |
| Six physical steps per tick and ordered simultaneous reactions | docs/HANDOFF.md:135-143 | VERIFIED | engine.ts:146-175 under src/small-match, tests/eleven-feedback.test.ts:37, tests.log lines 39-40 and 153-158. Local invariance test only. |
| Uninterrupted worker with sample and event recording, replay spin and seek | docs/HANDOFF.md:147-156 | VERIFIED | src/eleven/worker.ts:5-13 and recording.ts:35-43,118-121,174-198, tests.log lines 75-76 and metal.log. Inspector fields are not all returned to the rig. |
| Halftime preserves score and coach objects but rebuilds on-field controllers | docs/HANDOFF.md:158-161 | VERIFIED | src/eleven/match.ts:99-145 and tests.log line 75. Controller creation is inside the half loop. |
| Stopping early preserves observations and restarts for every prefix | docs/HANDOFF.md:162-162 | UNVERIFIED | F.md checks two 12-second event prefixes, not all private observations at arbitrary cut points. |
| A recording cannot resume the game, keepers have no handling, offside and restarts are limited | docs/HANDOFF.md:163-165 | VERIFIED | src/eleven/recording.ts:174-198, contact.ts:154-172, stock.json with four offsides and four indirect kicks. No full-law certification. |
| The other layouts and 2v1 drill are separate from autonomous 11v11 | docs/HANDOFF.md:171-173 | VERIFIED | browser-tests.log, command 31, F.md lines 26-37. |
| Previous timing, history and projection evaluations transfer as reported | docs/HANDOFF.md:174-185 | UNVERIFIED | No independent retraining. project24.log prevents replay. The text itself reports mixed effects. |
| Saved weights replay the previously scored openings on this branch | docs/HANDOFF.md:190-191 | CONTRADICTED | Commands 35 and 52. Node 24 and 26 both fail before the pilot can score. |
| First saved-weight command produces a report | research/experiments/README.md:9-21 | CONTRADICTED | timing.log, replay24.log. The failure protects against mismatched input files. |
| Earlier timing pilots, additional sightings and start-time studies report mixed or small effects | research/experiments/README.md:111-116 | UNVERIFIED | Historical populations and training seeds were not rerun. The timing replay failure is not a refutation of historical results. |
| Learned history helps persistent reactions, can lose on independent ones | research/experiments/README.md:117-118 | UNVERIFIED | B.md tests current teammate continuation memory. These are separate 2v1 experiments. |
| Small models, projected student, reversals under delay, sparse attention, retained habit and lower-grip transfer | research/experiments/README.md:119-125 | UNVERIFIED | project24.log, no independent rerun. Exact effects and denominators by line in source-lines.csv. |
| Earlier 64 one-minute games completed and replayed | research/small-match/confirmation/README.md:3-3 | UNVERIFIED | The current short contact scripts did not replay the frozen cohort. |
| Gaze integration, no established trained transfer and one 45.55 m target jump | research/receiver-scanning/HANDOFF.md:11-28 | UNVERIFIED | The older data use a different head. A current target jump in B.md cannot reproduce an older trace. |
| In the small-match example the stroke response can exceed the moving point speed | research/contact/bursts.md:19-19 | VERIFIED | trace.log and closing.log at 45.5189 s, seed 42. The current live analogue is in F.md. |
| Every powered kick differed from disc travel in the two old openings | research/contact/bursts.md:37-37 | UNVERIFIED | F.md supports existence in the current model. Those historical frequency totals were not rerun. |
| Twelve of 14 shots exceed the tested straight stroke capacity | research/contact/feasibility.md:3-29 | VERIFIED | stroke.log, rollup.txt, seeds 42, 1002, 1003. 7.5567 m/s in that model only. |
| Earlier learned balance benefit disappeared by five seconds, and a CPU budget was measured | research/README.md:40-51 | UNVERIFIED | No retraining or same-machine 500 Hz physics benchmark. A 4.2.0 browser walk cannot validate the 3.3.7 study cost. |
| Fit of four movements on a 1.80 m body | research/mocap/README.md:50-62 | UNVERIFIED | body.log verifies four recordings play. No new fit or ground-truth joint comparison for that bake. |
| Saved practice helps versus pooled but loses after opponent switch | research/experience/README.md:47-54 | UNVERIFIED | No repeated training or validation. This is outside the match decision loop. |
| G1 walk and stop with and without a push | research/g1-reference/PAIRED.md:25-29 | UNVERIFIED | The third-party robot assets were outside this test. |
| Walking and push studies are separate from the match | research/human-motion/README.md:5-14 | VERIFIED | labs.log vs F.md lines 26-37. No match path through the offline controller. |
| The browser can demonstrate recovery, case-dependent step choice, walking, stopping and local movement | research/human-motion/README.md:25-32 | VERIFIED | mujoco.log, step-choice.log, walking.log, walking-stop.log, movement.log, body.log. Cases 8 and 3 need different responses, and the delayed stop travels 0.32189 m farther. |
| Push feedback, trailing pulse, proportions, choice, rearming and directional rule give mixed transfer | research/human-motion/README.md:36-43 | UNVERIFIED | Specific offline contrasts not reproduced. Case 3 vs 8 alone cannot validate the 420 pushes. |
| Timing of an offline stop can add 321 mm and shortening can shift settlement by 706 ms | research/human-motion/README.md:44-46 | UNVERIFIED | Browser examples verify extra travel for two choices. The full offline phase sweep was not rerun. |
| The dense table has 62 passes, 8.753 mm max adjacent travel change, 1.984 s max settling | research/human-motion/README.md:47-48 | VERIFIED | research_check.txt recount of saved rows only. Physical rerun unverified. |
| Moving-foot push recovery, ankle load, fixed-stance receiving and replanning results | research/human-motion/README.md:50-57 | UNVERIFIED | No native rerun of the manipulations, saved assertions only. |
| Live demo uses MuJoCo 4.2.0 | research/human-motion/README.md:64-66 | VERIFIED | walking.log and mujoco.log. No evidence of 22-player performance. |
| A and B expose manual fits and estimated poses. Frozen B replay differs in one yaw value | research/human-motion/README.md:73-77 | VERIFIED | Commands 35,38,39. Drill and metric files identical, yaw delta about 1.11e-16 radians. |
| Corrected A fits improve knees and worsen ball error | research/human-motion/experiment-a/HANDOFF.md:41-52 | VERIFIED | a-test.log and evaluate.mjs:8-17 recalculate all saved metrics except timings. Baseline knee 13.09 vs 8.99 px for attempt 3, ball 5.38 vs 5.85. Attempt 1 scores 8.98 for knees. |
| The recovered anatomical side, depth and exact contact are correct in the original footage | research/human-motion/experiment-a/HANDOFF.md:48-53 | UNVERIFIED | The fit defines a left-foot cut, the original movie was unavailable and the handoff disclaims 3D truth. |
| Saved B detections give 17/19, 15/19, 10/19 and 24/24 accepted frames | research/human-motion/experiment-b/metrics.json:45-88 | VERIFIED | b-replay/metrics.json. Detection inference on the original files was not repeated. |
| CMU ankle errors are 15.7 and 14.9 cm, with 2 and 5 matched support transitions | research/human-motion/experiment-b/metrics.json:17-42 | VERIFIED | Frozen-detection rerun, reconstruct.py:68-85. These are not 2 or 5 successful strikes. |
| The four correction windows have the same 21 falls in 80 | research/human-motion/experiment-c/mpc/windows/README.md:3-17 | VERIFIED | research_check.txt recomputation of saved rows, with mean summed planning times of 213, 386, 774 and 2126 ms. The horizon remained 120 ms. |
| Stored C search outcomes rescue 27 without lost stable cases and median selected cost is 597 ms | research/human-motion/README.md:80-82 | VERIFIED | research_check.txt, stable 67 to 94, median selected 597.18 ms. Scope is saved data, not fresh physics. |
| The 96-trial search table has two remaining falls and increased sliding with unchanged early swing error | research/human-motion/experiment-c/mpc/windows/README.md:19-43 | VERIFIED | Recount in research_check.txt, 8 to 2 falls on 16 fresh cases. Only 10 of 27 rescues show qualifying flight. Native regeneration and generalization unverified. |
| Initial planner improves pushed completions from 6/32 to 7/32, with 4, 7, 9 falls as noise rises | research/human-motion/experiment-c/mpc/README.md:33-39 | VERIFIED | planner.txt recount of pushed rows. Clean starts exclude missing and noisy references. |
| Longer horizons reduce mean ankle error but raise fall counts on familiar and fresh groups | research/human-motion/experiment-c/mpc/horizons/README.md:3-12 | VERIFIED | planner.txt recount. 10, 15, 16, 14 falls out of 48 as horizon increases. No native rerun. |
| Terminal penalties leave 18 falls and reduce completions from 17 to 15 | research/human-motion/experiment-c/mpc/balance/README.md:3-12 | VERIFIED | planner.txt, saved rows for 64 pushes per setting. No claim about new pushes. |

### What the tests actually establish

- tests/body.test.ts:184 checks agreement with a recorded swing speed.
  F.md shows why a pose following that number can pass even when the swept proxy closes faster than the response speed.
- tests/body.test.ts:426 checks the sole when a keeper widens stance and tests/eleven-feedback.test.ts:349 checks when he guards a threat.
  Neither supplies arms or evaluates save probability by shot path.
- tests/eleven-feedback.test.ts:37 and tests.log lines 39-40 check a local permutation of simultaneous impacts.
  They cannot establish match fairness, friction accuracy or conservation through a prolonged squeeze.
- tests/eleven-browser.mjs:457-483 asks whether a browser replays the same computation.
  The answer can be yes even when the possession side takes no shots.
- The engine and lab tests are useful internal checks.
  In the runs above, none failed on the isolated turning rate, single-switch scarcity or imbalance in visits.
  No acceptance test comparing those three distributions to tracking or event data was identified.

## 4. Top findings, ranked by impact

### 1. Off-ball players repeatedly lose the direction of their runs. Critical. FACT.

In the six baseline games I counted 2959 turns of at least 60 degrees among 10454 eligible off-ball windows.
The two [Metrica Sports tracking games](https://github.com/metrica-sports/sample-data) yielded 19 among 11516 (base-turn.txt, totals.txt).
Each window consists of two consecutive one-second displacements, each averaging 3 to under 5 m/s.
I required the outfielder to be more than 5 m from the ball and at least 3 m from each other outfielder at all three samples.
The ball had to be on the pitch and travel over 1 m each second.
These are overlapping windows, not independent observations or a human population estimate.
Tracking filters, the identity of the two opponents, the assumption that the first tracking player is the keeper, and the selection of play can affect the comparison.

The concrete example is home-2 on 83167, 9-11 s (frames/open/060,070,080.jpg).
The angle between paths was 171.46 degrees.
He braked to 0.247 m/s at tick 198.
While his action remained support, the destination moved from (-8.14,20.72) at tick 184 to (-14.87,17.35) at 192.
He was over 17 m from the ball.
The code updates possession estimates and support destinations in src/eleven/decisions.ts:262-284,427-443,490-545.
The motor pursues that point using distance, facing, plant and a speed cap (src/small-match/movement.ts:31-46).
The intended movement lacks a separate pace request (src/small-match/model.ts:37-45).

**Falsification.** The original critic mixed pitch origins in one isolation filter.
I centred both ball and players, reran all six seeds and replaced the original C.md isolated counts with base.py and totals.txt.
Even without isolation the rates were 9587/34238 vs 109/18109.
Swaps yielded 2993/10416 and reversed ends 2954/10341 with isolation.
Replaying home-2's recorded commands reproduced 37 positions exactly.
Holding only the target through tick 207 changed his tick 208 x velocity from -3.58 to +0.10 m/s and moved him 4.42 m from the original position by tick 220 (C-cause.mjs, C.md lines 37-50).
That demonstrates a cause in this example.
It does not assign every reversal to that cause.

**Why it matters.** A viewer sees a supporting run abandoned before any local challenge.
**Direction.** Let the player choose a pace and a duration for occupying a lane, with specific evidence that warrants abandoning it.
Test on immediate defensive transitions as well as slow buildup.

### 2. One plan barely reaches shooting territory. Critical. FACT.

The possession plan made 3564 passes to the opposing 2902, yet produced six shots against 56 (totals.txt).
On 2203 the totals were 645-468 passes, 0-15 shots and 0-5 goals.
After swapping plans the shot count was 14-0 for that seed.
Across the six, even a stricter radius of 15 m showed a 5-46 visit deficit.
The live chooser subtracts preparation and lane risk, then the plan prices progress and room for the next action (src/small-match/player.ts:192-210, src/eleven/decisions.ts:618-635).
Roles set the starting geometry as well as ongoing options (src/eleven/formation.ts:22-38).

**Falsification.** The preferred shooting side followed the plan in all six swaps and survived six changes of ends.
Neither single-setting change met the threshold in plan.txt.
This narrows the explanation to the plan package interacting with this opponent.
It does not distinguish initial geometry, pressing, risk, player traits, coaching, or iteration effects in general.
One seed, 2202, even let the possession team win 1-0 on two shots to six.

**Why it matters.** A manager can recognize the attacking shape and still have no credible path to goal.
**Direction.** Trace the first lost outlet at each failed progression, including who saw it, whether the pass was feasible and what a defender could intercept.
Use several unfamiliar opponents and equal-plan controls before changing any weights.

### 3. The ball can meet the modelled boot and still fail the closing test. High. FACT.

The motor returns a swept point plus a separately prepared scalar (src/small-match/movement.ts:108-128).
The sweep uses the point for intersection, then substitutes facing times swing for a qualifying frontal strike (src/small-match/rules/contact.ts:152-172).
On 83167, tick 221, substep 5, away-8's point closed at 2.303 m/s along the normal against 1.747 m/s ball travel, but the substituted speed was 0.171.
The solver rejected it.
Tick 222 supplied a different request (F.md lines 8-17).

**Falsification.** Replaying with only the returned swing zeroed registered a passive touch at fraction .825.
Seed 2201, tick 213, substep 2 reproduced the difference at .496.
Both unmodified 12-second event prefixes matched.
The probe changes the response regime and cannot infer the correct outgoing speed.
Conversely, a prepared, stationary point 0.01 mm inside the threshold launched a stationary ball at 16.894 m/s with no point travel (C.md lines 94-103).
This is a disagreement between representations, not proof a real anatomical boot made contact.

**Why it matters.** A player can prepare a strike and lose a contact the moving geometry would otherwise produce.
**Direction.** Use one achieved path for approach, impact speed and replay.
Test a weak carry, a full strike, a miss and a deflection at equal relative speeds.

### 4. The grounded attack has too few routes around pressure. High. FACT.

The match offers carries towards points 2.6 or 4.5 m ahead, ground passes with requested swing capped at 11 m/s and shots at 12 m/s (src/small-match/player.ts:212-275, perception/reach.ts:32-54).
The boot normal is horizontal and high balls skip it (rules/contact.ts:154-172 under src/small-match).
The maximum 20 Hz clearance in all 30 runs was 0.272 m (rollup.txt).
One of 62 baseline shots started farther than 20 m from goal.
In [StatsBomb open events](https://github.com/statsbomb/open-data), 479 of 1218 open-play foot shots were beyond 20 m (zones.txt).
The reference converts 120 by 80 coordinates to 105 by 68 m.
The game labels intended strikes while the provider annotates events, so this contrasts distributions without assuming identical definitions.

There were zero single passes travelling 34 m laterally to a teammate in 4626 baseline non-restart opportunities ending at a different teammate's next contact.
The stricter StatsBomb comparison had 388 of 16776 completed regular-play, untyped passes with a recipient.
Every one of the 60 matches had at least one (switch.py, switch.log).
This is a geometric screen, not a classification of tactical intent.

**Falsification.** In the reversed-end cohort one pass travelled 35.82 m across the field from 4572.841 to 4579.431 s on 2203.
All 18 original, swapped and reversed games contained a multi-pass switch within ten seconds (attack-test.txt).
On 2201 one moved the ball across 50.39 m in 8.78 s.
A hard-coded impossibility is false.
A 40 m pass is penalized for time, distance beyond 30 m and risk (src/eleven/decisions.ts:631-635).
The contribution of each penalty is unmeasured.

**Why it matters.** Width can be visible for a long time before the weak side can exploit it.
**Direction.** Compare the predicted and executed arrival of a ground switch, a lifted one and a relay against the same pressure.
Model the receiver, interception and keeper response together.

### 5. The match gives every outfielder the same physical ceiling. High. FACT.

All 120 baseline outfield appearances reached 6 m/s within .001 m/s (matches.csv).
That is 21.6 km/h.
The same cap, acceleration and turn limit apply to both teams (src/small-match/model.ts:14-20, movement.ts:18-46,108-143).
Gait stores support and swing preparation, with no exertion reserve feeding the next run.
The only listed abilities are peripheral vision and pass lead (src/eleven/decisions.ts:20, match.ts:25-44).

The [SkillCorner 2024/25 A-League aggregates](https://github.com/SkillCorner/opendata/tree/master/data/aggregates) gave median PSV99 of 28.36 km/h for 133 qualifying player rows with at least ten matches (C.md lines 63-76).
The median top-five field is a separate 29.8 km/h statistic (reference.txt).
The simulated outfield mean of 14.27 km across adjacent non-restart samples gives 158.6 m per scheduled minute.
The provider median is 114.45 m per minute with different tracking and stoppages.

**Falsification.** The common active-play displacement filter in C.md narrowed the four-game comparison to 149-150 vs 140-146 m/min.
That weakens any precise claim about excess workload.
It cannot explain the hard maximum.
Late 45, 90 and 180 degree commands did incur progressively greater braking, so an accusation of free turning fails (C.md lines 50-58).
The baseline fastest shot was 17.19 m/s versus 32.1 and 27.1 m/s preferred and other-leg measurements in a [five-player kicking study](https://pubmed.ncbi.nlm.nih.gov/16608767/).
Maximal lab kicks are a capacity reference, not the mean demanded of a match.

**Why it matters.** Leaving space behind the line and asking for a second recovery sprint have almost no athlete-specific physical cost.
**Direction.** Vary force, speed and recovery capacity in the same movement and arrival functions.
Require held-out recovery runs and pace selection, not just a faster top speed.

### 6. The keeper and restarts cannot produce normal match rhythm. High. FACT.

The keeper positions and closes down using src/eleven/decisions.ts:86-124,404.
The solver still supplies the same boot as every other player and no catch or hand reach.
In 83167 a 2402.116 s shot got keeper contacts at 2402.978 and 2403.025 before crossing at 2403.470 (A.md lines 54-57).
There was no permanent save state.
Across six baseline games there were six corners and 68 kick-ins.
The comparison matches averaged 10.55 corners and 47.7 throw-ins per match, with 25.4 shots vs the game's 10.33 (reference.txt, totals.txt).
A kick-in deliberately omits the requirements of [IFAB Law 15](https://www.theifab.com/laws/latest/the-throw-in/).
README.md:23 and docs/HANDOFF.md:165 disclose these limitations.
The baseline mean was 88.80 minutes without the restart flag.

**Falsification.** The inherited 57 goals include 16 with a keeper touch after the shot.
Neither the closest root distance nor the scorer field proves a pass through the goalkeeper.
Keeper positioning tests pass (tests.log lines 54-59).
Three shots in the 83167 baseline became goals, while 2201 had ten and no goal.
Nothing here estimates keeper skill at fixed shot quality.

**Why it matters.** A save that holds possession, a parry into danger, a blocked cross, a foul and a throw-in lead to different next decisions.
**Direction.** Test matched trajectories against a responding keeper, then measure the next live action and restart setup.
Do not tune total goals independently of shot supply.

### 7. Height and ground travel disagree across subsystems. High. FACT.

A stationary boot with a ball starting at (.060,.205,.124) m moving at (-10,0,-1) m/s gave zero touches over 50 ms.
At 5 ms horizontal separation was .205245 m and clearance .118879 m, inside .21 and .12 m while closing.
The code checks height at planar entry only (src/small-match/rules/contact.ts:154-157, ankle.ts:9-14).
Lowering the start 5 mm or advancing the free trajectory by 4 ms produced a touch (A-contact.txt).

A 15 m/s pure roll stopped at 63.00 m in the dry match and 66.14 m in the lab.
On slick ground it was 80.45 vs 86.03 m (range.txt).
The lab handles drag before slip resolution while the match allocates sliding time separately (src/physics/motion.ts:51-63, src/small-match/turf.ts:15-60).
The dry 11 m/s square pass stopped at 37.69 m.
The estimator still returns 5.91 s for 40 m (src/small-match/perception/reach.ts:32-54).

**Falsification.** The same kick travelled 50.27 m on slick ground.
The receiver can come short, and the estimator is explicitly approximate.
No match-wide miss frequency or proof of numerical energy generation follows from these probes.
The 4 ms offset tests phase, not convergence under timestep refinement.

**Why it matters.** Calibrating a pass in the lab need not predict the range or first contact the player gets.
**Direction.** Validate one shared free-ball integrator and the intersection of height and horizontal contact intervals across phase offsets and split steps.

### 8. Information changes play, but the player's history is short. High. FACT.

At 12.60 s in 2201 home-10 saw home-5.
The pass left at 12.983 and arrived at 14.174 s.
Omitting just that sighting left a 50 ms estimate, changed aim, delayed the pass to 13.518 and let away-8 touch first at 14.236 (B.md lines 7-16).
In a controlled history, an earlier stop by home-7 shortened the lead by .424 m while the final four beliefs matched (B.md lines 54-62).
Tracks expire and the brain is recreated each half (src/small-match/perception/sight.ts:45-98, runs.ts:13-34, src/eleven/match.ts:99-121).

**Falsification.** On 83167 removing home-8 instead shifted aim by .13 m with no receiver change.
Moving an unseen opponent yielded zero differences in 6016 matched observations or requests, and changing raw ball vx by 10 m/s changed zero of 16412 requests in the paired openings.
Coaches separately read whole-pitch estimates (src/eleven/match.ts:47-91,120-129).
Changing a name had no effect.
Changing pass lead from .92 to 1.17 shifted one aim .375 m.
A .20 m ball displacement changed ten of eleven observers who saw both trajectories immediately, three by over 1 m in requested destination.
Requested changes do not establish impossible physical reflexes (B.md lines 32-62).

**Why it matters.** The player can adapt to a runner now, yet the match has no demonstrated route for carrying that relationship through the break or a later game.
**Direction.** Keep a per-player forecast of a teammate's continuation with uncertainty.
Test retention, forgetting and learning the opposite habit while keeping current evidence fixed.

### 9. The replay omits movement cues the rig expects. Medium. FACT.

The match adapter left the animation acceleration input at zero in all 462 inspected samples even when 251 speed changes exceeded 1 m/s squared in magnitude.
The recorded frame also omits the intents used by the preparation branch (src/body/controller.ts:50-54, src/body/match.ts:34-48,115-141, src/body/animation.ts:195-198, src/eleven/recording.ts:118-121,174-198).
At tick 27 on 83167, restoring the original intent alone changed away-9's brace weight from .249 to .708 (F.md).
At tick 64 a different player changed from .017 to .081 (E.md).
Wide projected the ball to 2.58 pixels against a 2.82 pixel centre spot at open/050.

**Falsification.** Braking still contributes and the keeper has a special stance.
Four opening contacts measured only 1.5-3.7 mm nearest-shoe gaps.
The apparent support-foot shift in pass/012-014 is consistent with camera motion.
The magnitude of a viewer's perception of the missing preparation remains UNVERIFIED.

**Why it matters.** A spectator has little warning of who will take the next action.
**Direction.** Test the same recorded event with and without physically derived acceleration and readiness, score anticipation before contact and verify seeking remains deterministic.

### 10. The advertised research replay is broken and the body results have limited scope. Medium. FACT.

The published timing replay aborted on Node 24 and 26.
The projection replay also failed on Node 24.
The code expected cd1111d2... and measured e2f3ddf3... (timing.log, replay24.log, project24.log, research/experiments/timing.ts:101).
The fingerprint combines source files (simulation-engine/batch.ts:39-52).
It cannot tell whether a numerical output changed.

Separately, planner.txt and research_check.txt reproduce the reported direction of the saved motion comparisons.
The offline search improved stable outcomes from 67 to 94 in 96 pushed cases and completed steps from 29 to 54.
Of 27 rescues, only 10 had qualifying trailing-foot flight and the foot with greater displacement averaged 9.87 cm of slip in the contact audit.
Selection took a median 597.18 ms among 29 selected responses versus 40.11 ms over all 96.
The 13.298 cm early swing error is unchanged because intervention follows that window.
Among 16 fresh trials there were 8 falls before and 2 after.
Only those 16 are marked fresh.
The initial audit comparison in research_check.txt tests all 29 selections against 27 rescues and returns false.
Restricting to actual rescues matches all 27 IDs, as shown on the final line.

**Falsification.** Five separate browser checks passed, including a six-step 1.935 m walk at approximately .410 m/s and a 0.322 m stop-choice difference (walking.log, walking-stop.log).
The saved search work has no demonstrated transfer to 11v11.
The frozen timing workflow and humanoid experiments are different studies.

**Why it matters.** A successful offline recovery can look like a match breakthrough despite never affecting a duel.
**Direction.** Preserve a reproducible environment for every published model and demand a held-out pass or challenge through the actual match API before transferring a controller.
Keep the mismatch guard.

## 5. Blind comparison with real football

I compared the fresh 83167 game with the existing [DFL Bundesliga Data Shootout](https://www.kaggle.com/competitions/dfl-bundesliga-data-shootout/data) scouting-feed clip [0bfacc_0.mp4](https://huggingface.co/datasets/dbal0503/Bundesliga/blob/main/Bundesliga/Clips/0bfacc_0.mp4).
It shows Stuttgart signage.
I could not independently identify the opponent or match date.
The [side-by-side sheet](paired.jpg) shows the simulated Wide view at 4, 8 and 12 s and scouting footage at 1, 5 and 9 s.
These are different passages, angles and scales.
I also examined the [broadcast finish](finish.jpg), [touchline contact](E-pass-feet.png), [real receiver](E-real-touch.jpg), [tactical duel](E-duel.png) and [wider real sequence](dfl.jpg).
No real goal or matched restart was established in that short clip.
The conclusions about saving and stoppages below also use game events and external data.

The footage makes the origin obvious.
To remove likeness, rendering and scoreboard cues I separately judged [24 randomly ordered, mirrored trajectory panels](panels.png) from pre-existing Metrica games 1 and 2 and simulations 3101-3103.
Each showed the last roughly 3 s at 5 Hz with the source hidden.
I classified tight curls and disconnected runs as simulated, knowing the classes were balanced.
I wrote [the predictions](prediction.txt) before opening [the key](blind-key.json) in command 17.
I got 22/24, misclassifying real panel 19 and simulated panel 21 (zones.txt).
This is one informed reviewer using a preselected sample, with exposure to earlier diagnoses and repeated games.
It is not a blind human preference test, an estimate of what fans would detect, or evidence of which visual cue caused recognition.

| Gap | Observation | Traced mechanism and limit |
|---|---|---|
| Off-ball movement | Home-2 runs back across the lane he just covered at 9-11 s. Tight reversals persist in anonymized trails. | Changing support targets plus point pursuit. Finding 1 verifies one cause by intervention. |
| Spacing and buildup | The blue side leaves its wide options visibly apart while many attacks remain local. On 2201 at 455 s there is a back three, two ahead and five further forward. | Role anchors and inverted support in src/eleven/coaching.ts:29-66 and decisions.ts:326-340,444-457. Long switches and resulting access are measured separately in findings 2 and 4. |
| Scanning and weight | At 7.44-8.64 s the real white receiver changes stance and leans in advance. The touchline sequence at 2626.65-2627.50 shows the kick more clearly than the preparation. | Gaze requests exist in decisions.ts:612-617. Readiness and acceleration are lost on the route in finding 9. At roughly 11 pixels per nearby player in Wide, a missing visible glance cannot demonstrate absent sensing. |
| First touch | At 350.575 s red 4 gained diagnostic control. Blue 9 supplied the next event, a shot at 352.205 s, without any guaranteed transfer of ownership. | src/small-match/engine.ts:258-275 and player.ts:212-241. A control label can mislead an observer. At 2627.324 s a 14.20 m/s pass falls between frames 013 and 014, so the screenshots alone cannot adjudicate the striking shoe. |
| Acceleration | The runner brakes, checks and races off again. The wide paths give little distinction between athletes. | Finding 5. Shared motor and no effort request. An instant reversal claim failed. |
| Contact and grounding | 25 records in the 1326.839-1326.935 contest, one powered. The four measured opening contacts visually meet the shoe. | Contact reporting is per impulse, src/small-match/rules/contact.ts:93-106,223-232. src/body/contacts.ts:149-183 reconstructs a visually plausible side afterwards. A close visual gap cannot validate impulse physics. |
| Keeper | Broadcast frames goal/068-070 show an upright keeper moving across the shot. | Positioning in src/eleven/decisions.ts:86-124 cannot add reach missing in the boot solver. No matched real save was in evidence. |
| Ball and camera | In open/050 the ball all but disappears against the centre mark. In duel/010-011 a label shifts about 27 px over 150 ms, versus about 7 px of possible runner movement at this scale. | src/eleven-view/camera.ts:25-37,70-107, shape.ts:36-67, src/match-view/ground.ts:71-78. Tactical recomputes label separation. The real shot is much tighter, so compare framing before changing geometry. |
| Tempo and restarts | The first goal crossed at 353.068 and the centre restart was placed at 353.100. The live viewer deliberately holds the goal for 1100 ms. | src/small-match/engine.ts:112-125,238-246 and src/eleven-view/view.ts:348-357. Presentation time disguises some missing match-time activity. It does not supply throw-ins or fouls. |

### External evidence limits

Commands 23 and 69 used pre-existing local copies of four Metrica files, one SkillCorner aggregate and 60 [StatsBomb event files](https://github.com/statsbomb/open-data/tree/master/data/events) for the 2015/16 Premier League.
All 65 matched public Git blobs, allowing newline normalization (sourcecheck.py, sourcecheck.txt).
[reference-matches.json](reference-matches.json) gives IDs and row counts in the column order in reference.txt.
The set is a convenience sample.
It averaged 2.67 goals, 3.63 headed shots and 234.82 high passes per match.
The latter include set pieces and cannot be mapped directly to ball clearance.
A score of 2-1 can therefore coexist with a very different distribution of actions.
No target score or quota for actions follows from these comparisons.

## 6. Blind spots

1. **What has to happen for a run to finish?** A destination can change without a change of action label (C.md lines 37-50).
   Measure commitment length, progress before cancellation, nearest new threat and cost of a late reaction.
2. **Which attacking choices were actually available?** Counting successful passes alone hides the choice between an unseen outlet, a visible but unreachable ball and a physically possible option rejected by pricing (switch.log, range.txt, B.md).
   Collect that funnel at each failed progression.
3. **What does a contact mean across systems?** Preserve raw impulses for the referee and independently label episodes, deflections, touches and next controlled action.
   The 29-record passive squeeze and the 350.575 s control change show why a count needs a definition (A.md, G.md).
4. **How much of the movement difference is measurement?** Apply the same missing-data mask, smoothing and camera projection to generated and real tracks.
   Report independent matches, not just millions of overlapping samples (base.py, compare.py).
5. **Who is actually responsible for information?** Isolate the omniscient sideline input from an individual's private view by delaying only coaching updates (src/eleven/match.ts:47-91,120-129).
   A hidden-opponent test on an individual cannot answer that.
6. **Can a coach infer a cause without the inspector?** Compare a viewer's call before the event to the blinded trace afterwards.
   A readable shirt or visible contact alone cannot demonstrate that coaching judgment is possible (E.md, docs/observer.md:17-20).
7. **What survives a substitution, break or later meeting?** A half recreates player controllers, the coach survives, and a frame cannot resume either side.
   Measure which beliefs persist, who benefits from old experience and what happens after an opponent changes habits (docs/HANDOFF.md:158-165).
8. **How expensive is a successful action under a deadline?** The saved search cost is conditional on intervention.
   Compare deadline misses, sliding and subsequent useful action for the same disturbances and level of sensing.
   A median over all pushes hides tail cost (research_check.txt).

## 7. Separate critic reports

Seven fresh-context critics received the repository and raw evidence without my conclusions.
A separate GPT-6.2 Sol review challenged the main findings.
The full independent responses and commands are linked in section 2.
The following are my reconciled summaries.

**a. Simulation and physics.** The 20 Hz decision and 120 Hz solver clocks produced the same 83167 event, coaching and final hashes across Node versions.
The minimum measured body separation was .640 m yet two effective boot centres came within .00562 m at 2574.45 s (A-match.txt).
There were 1682 close pair samples, not that many distinct tackles.
The descending miss is phase-sensitive.
Cross-browser determinism and small-step convergence remain UNVERIFIED.

**b. Game AI.** Private information is causal on the tested paths.
A missed look sometimes changes the next receiver and sometimes does not.
One player's pass estimate responds to earlier motion of that particular teammate.
A preassigned name does not supply a personality.
The pitch-wide coach is a distinct information channel (B.md lines 7-63).

**c. Biomechanics.** The clearest movement anomaly is the frequency of braking and redirecting over whole seconds.
The corrected comparison is in finding 1.
A square strike transferred speed at a ratio of 1.408 in the controlled test (C.md lines 94-111).
That ratio is compatible with a [small kicking study](https://pubmed.ncbi.nlm.nih.gov/16608767/), despite much lower absolute attainable speed and no separate kicking-leg path.
A ratio of group means does not validate moving strikes.

**d. Coach.** In the critic's settled midfield sample both wingers supplied more width than the backs in 2055/2124 home observations.
Both backs supplied more width in 1428/1434 away observations.
The strict home 3-2-5 appeared in 538/2124.
This resembles some relationships described by [UEFA on City against Madrid](https://www.uefa.com/uefachampionsleague/news/0281-180d619da997-c0a9d363f3eb-1000--analysis-city-overwhelm-madrid/) and [Coaches' Voice on Liverpool](https://learning.coachesvoice.com/liverpool-manchester-city-premier-league-2019-20-title-race-jurgen-klopp-pep-guardiola/).
On 2201 a press at 1549.87 ended in recovery at 1552.89 s, while the 354-363 s exit escaped.
At level scores the away side more often got two defenders close after final-third losses, yet recovered less often within five seconds in that subset.
The recovery ordering reversed elsewhere (D.md lines 9-35).
A historical team identity or superior counterpress is UNVERIFIED.

**e. Technical art.** Broadcast keeps the finish legible.
Wide loses the ball and makes most gaze and readiness cues unresolvable at 720p.
The technical defect is missing pose inputs.
Camera motion explains some apparent foot drift (E.md lines 8-44).

**f. Architecture.** 3v3 and 11v11 share the motor and solver through stream.
The lab and match contact paths are distinct.
The live generator sends packets progressively, with no in-play manager input in src/eleven/worker.ts:5-13.
The readiness branch is unreachable through the decoded match frame, yet still useful with original intents.
In two 20 s controls erasing returned phase and collapsing plant laterality preserved all 64 and 32 events, while making all supports airborne prevented kickoff (F.md command 27).
The gait itself is not dead.
Deleting the replay adapter merely relocates time and identity mapping.
Unifying the two ground-update rules removes a measured disagreement.
No runtime import of the offline search into the tested match path was found.

**g. Skeptic.** Improving a joint model alone cannot give a manager a credible switch, a stable supporting run or a pressure response they can recognize.
A shot immediately after an opponent had control shows that physically independent surprises already occur (G.md lines 26-37).
Test whether a more detailed body changes what the spectator can anticipate in that same situation.

## 8. Pre-mortem

These are ranked failure hypotheses, not predictions.

1. Two years of work went into better feet while twenty players kept aborting their runs.
   The warning was 2959 selected turns and a reproducible reversal without a nearby defender (finding 1).
2. The launch fixture hid a nearly unusable attacking plan.
   The warning was the deliberately selected seed in README.md:18 and the three other matches with no home shot.
3. Offline controllers won their benchmarks by surviving or sliding while adding no usable action to a match.
   The warning was 94 stable endings but only 54 completed steps and 10 rescues with qualifying trailing-foot flight (research_check.txt).
4. Every season looked different only on the scoreboard because decisions did not persist.
   The warning was the halftime player-controller reset, the two roster attributes and missing manager input (findings 5 and 8).
5. The team lost the ability to tell improvement from drift.
   The warning was a failing published replay, two ground trajectories for one input and a browser readout test sensitive to timing (findings 7 and 10, seek2.log).

## 9. What is genuinely promising

- **A causal replay can answer a football question.** Removing one sighting changed the receiver on 2201 and did not on 83167 (B.md).
  This can distinguish a lack of information from bad execution without manufacturing a result.
- **A coach's instruction can have a measurable effect.** The paired plan exchange changed which players supplied width and reversed the shot advantage (D-four.txt, rollup.txt).
  This supplies a control condition for future testing.
- **An offline teacher has informative failures.** In the stored horizon table, ankle error improved from 14.00 to 13.09 cm at 480 ms while falls rose from 10 to 14 of 48 (planner.txt).
  The separate recovery search reduced falls even on 16 fresh cases.
  Those opposing results can test a cheaper controller against stability, landing and tracking at once.

## 10. What may be fundamentally misguided

The risky premise is that increasing anatomical accuracy automatically increases perceived football realism.
The saved prediction study already separates improved tracking from worse balance.
The match adds a second separation between visually reconstructed contact and a simulated decision.
Neither tells us which change a spectator values.

Give observers matched, anonymized clips from four conditions using the same situations and cameras.
Cross current versus more stable run decisions with current versus richer body execution.
Compare both a dots-only view and the final rig.
Ask which receiver will get the ball before release, what the defender was protecting, and which clip resembles a real game.
Record errors and confidence before revealing the result.
If richer bodies alone improve held-out prediction and realism at least as much as changed decisions and meet the measured compute budget, prioritize them.
If the dots already expose most of the gap and only decision changes close it, shift effort to actions and perception.
A strong interaction means test the two mechanisms together before selecting either.

## 11. Possibilities from outside disciplines

- **Human factors and control engineering.** Test a short commitment to a lane with a separate trigger for genuine danger.
  Compare false cancellations to delayed response on a turnover, using the example in finding 1.
- **Signal processing.** Apply the same tracking filter, sampling, dropout and position-error distribution to both datasets before interpreting the rapid-turn tail.
  The reversed conclusion at a shorter timescale in section 12 makes this a necessary control.
- **Robotics.** Measure a recovery by the next achievable task, such as redirecting a pass while disturbed, within a physical and computation deadline.
  Slip and support changes must be checked independently of upright survival (finding 10).
- **Psychophysics.** Hide the final half-second before contact and ask a viewer to identify receiver and action.
  Compare pose inputs at equal projected player heights before commissioning more clips (finding 9).
- **Learning and memory.** Change a runner's habits after halftime and test whether experience helps, then how quickly obsolete beliefs are discarded.
  Compare to the same player with reset memory using fixed live observations (finding 8).

## 12. Rejected findings and why they failed falsification

| Rejected or narrowed claim | Decisive check |
|---|---|
| The home slot or starting end explains the shot deficit by itself. | All six swaps reversed the shot leader and all six end changes preserved it. Smaller biases remain possible. |
| Pressing alone makes the entire difference. | Home press .86 led shots once. Directness .65 led zero times. Equal-plan and interaction studies remain open. |
| The possession plan cannot score. | 83167 produced two home goals and 2202 produced one. |
| The team cannot switch fields or make a 34 m lateral pass. | attack-test.txt reports a chain in every one of the 18 tested matches and totals.txt records 35.82 m in one reversed-end game. |
| Every reversal is instant or driven by collision. | Home-2 slowed nearly to rest. On the different all-player 0.2 s screen with both speeds above 1.5 m/s, turns over 90 degrees were 17/212079 simulated vs 108/331147 real (turns.txt). The all-timescale claim fails. |
| Every ball can only move on the ground. | The peak measured clearance was .272 m. Horizontal commanded strikes can still exchange vertical motion through spin and rebounds. |
| The keeper never acts, or the ball routinely passes through his legs. | A position policy and two touches on the same goal exist. Root proximity does not reconstruct anatomical leg intersections. |
| The solver creates energy whenever an outgoing ball is faster than a runner. | A moving foot may do work. No closed energy account for the whole contact system was established. |
| A controlled ball is owned, so a quick turnover must be scripted. | The control diagnostic is independent of motion. The red-4 to blue-9 sequence and actual whole-ball crossings survived the check. |
| Players simply read true hidden opponents or raw ball velocity. | B.md matched perturbations had zero request changes on the tested hidden-path and velocity cases. Universal secrecy remains unproven. |
| Players have no memory or individual differences. | The history, peripheral-vision and lead probes changed a forecast or aim. The lack concerns persistence and breadth. |
| All players visibly skate and every foot misses. | Four opening gaps were millimetric. Camera compensation explained the sampled moving plant. Wider coverage remains necessary. |
| The viewer always skips goals and must wait for the whole match. | Paused captures bypass the crossing hold, while normal playback holds 1100 ms and the worker sends incremental packets. |
| A stale inspector persists on a newly rendered pitch. | browser.log failed once. seek2.log found mixed control and readout while buffering between input and draw. The next draw corrected it and unavailable data cleared. No stale painted frame proved. |
| The gait and all replay code are disposable. | F.md command 27 removed laterality for two short prefixes, but zero support prevented kickoff. The viewer relies on the adapter for time and identity. |
| The 7.557 m/s stroke bound is a human limit. | stroke.log reproduces it only in the trial's forward 0.11-0.59 m envelope with the given acceleration and braking. |
| Better knee pixels or 100% detection means accurate contacts. | A's ball error worsened. B's known-pose ankle errors were roughly 15 cm, and support transitions were missed (claim ledger). |
| A reported 93% reduction establishes robust match locomotion. | 27/29 is the relative fall reduction in the stored study. Only 16 fresh trials and no in-match transfer. Longer planning increased falls in a different test. |
| The replay error proves that the old result was wrong or the live ball changed. | simulation-engine/batch.ts:39-52 compares a source fingerprint. No causal difference follows without a matched replay. |

## 13. If I took over today

The following thresholds are proposed decision rules for experiments, not claims about universal football norms.
Freeze them before evaluating new opponents.
Reject any candidate that breaks deterministic replay or changes a result by forcing a goal, possession transfer or pass completion.

1. **Hold a supporting lane, then break on real danger.**
   Start with the 83167 home-2 sequence, an actual turnover and an opposite-flank run.
   Compare the current controller to a version that chooses pace and can ignore transient destination changes.
   Evaluate 12 unseen seeds with swapped sides against at least two additional plans and separately filtered real tracking.
   Pass if the median match rate of isolated turns under finding 1 falls by at least half, median time to enter covering distance on genuine losses worsens by at most 0.20 s, and the result holds for each opponent.
   Also require a majority of at least 12 blinded observers to prefer the changed movement in two of three held-out sequences.

2. **Take a wide option from perception to a first touch.**
   Sample at least 100 matched attacks with a free far-side teammate and 100 with an interceptor or an unseen runner.
   Independently exchange role geometry and scalar instructions, then compare ground, lifted and relay options with identical player observations and physical constraints.
   Track sightings, feasible routes, requests, actual arrivals, next action and 20 m visits.
   Pass if predicted arrival is within 0.25 s on at least 90% of unobstructed reachable deliveries, no unreachable ball receives a finite direct-arrival prediction, and open-side progression improves on both held-out opponents without a greater than five percentage point increase in immediate turnovers.
   Count a deliberate relay as a valid solution and do not require equal shot totals.

3. **Make a disturbed first touch physically accountable.**
   Replay the two live closing candidates and the 5 mm descent pair, then run mirrored carries, first touches and blocks over a grid of eight substep offsets with and without a shoulder push.
   Test the same incoming ball in lab and match with a separately calculated contact interval and a refined-step reference.
   Pass if there are zero missed closing intervals and zero impulses on separated paths in the controlled set, the recorded contact side agrees with the rendered side throughout, and stopping distances agree to 1% on all three surfaces.
   In at least 32 fresh disturbances, require no additional falls over the conventional control, lower median slip and more successful next touches before an opposing interception.
   Report computation per player and the 95th percentile separately from success.
   Keep the slow predictive search offline until it passes a declared runtime budget.

