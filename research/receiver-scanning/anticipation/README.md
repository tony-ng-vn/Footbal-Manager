# What made the receiver better?

**Read the run-up, meet the pass with room to brake, and use the last sighting of pressure to angle the first touch.**
On 12,000 new standard passes, this receiver failed to receive and retain 94 times.
The previous receiver failed 3254 times.
That is a **34.6-fold reduction in failures**, with retention rising from 72.88% to 99.22%.

The large gain came from the receiving technique.
With the previous gaze policy and new movement there were already only 126 failures.
Switching to the new gaze saved 44 of those passes and spoiled 12 others.
Putting the new gaze on the old movement actually increased failures to 3422.
The experiment **does not establish a tenfold improvement in scanning**.

The main limitation is how reliably the opening geometry reveals the intended kick.
When the passer started directly behind the ball regardless of the chosen direction, the reduction fell to **1.8-fold**.
These are results from an isolated, synthetic 2v1.
There is no measured 3v3 or 11v11 benefit.
In [200 unchanged 3v3 matches](match.md), the passer-to-ball line was visible and accurate to ten degrees on 64% of live teammate opportunities 200 ms before the kick.
At 500 ms that fell to 36%.
The cue is much less reliable than in the drill.

## Watch the same decision twice

Open [the offline replay](../viewer.html) and select **Anticipation**.
No local server or network is needed.

1. In **Read the run-up**, compare the blue crosses before the kick.
   The revised player expects the pass to travel at an angle and moves farther towards the passer.
   Use **Touch** and **End** to compare the two players.
   Ball tracking with the new movement also succeeds here.
2. Select **Next** for the same intended pass with the starting clue removed.
   The new player initially aims straight ahead.
   The ball comes off the first touch at 4.98 m/s instead of 1.95 m/s and control arrives too late.
3. In **See the pressure**, both players have the same receiving technique.
   Toggle **World** to separate the spectator's view from the player's observations.
   Compare **Memory**, **Touch** and **End**.
   Both players gain control but the defender reaches the centred touch.
4. The final example shows a loss from looking away.
   The **Original gaze** tab reproduces the earlier six examples.
5. **First touch** opens three separate [follow-through examples](touch.md#watch-the-follow-through).
   The default pair changes movement only after an identical first contact.

These are selected validation examples, including changed conditions.
All outcome rates below use different starts.

## What the experiment measures

A failure includes missing the reception or losing the retention check.
A reception needs a physical touch and sustained control within one second.
The player must be in control 600 ms after first control with no intervening opponent contact.
The [original study](../README.md#five-players-identical-openings) gives the distance, height and relative speed criteria.
A quick control occurs within 350 ms of first touch.
An interception means the defender touched the pass first.
A later recovery is possible.

The [protocol](protocol.md) defined the loss test and a separate test for attention before trials.
Each comparison uses the same openings, player limits, ball and opponent settings under both policies.
The defender can react differently to the receiver's movement.
The harness checks identical passer strikes including their time and speed.
There was a kick in every confirmation opening.

| Vision | Starts | Old failures | New failures | Rescued | Spoiled | Loss factor | Test margin per 100 with 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Standard](results/standard.json) | 12,000 | 3254 | 94 | 3177 | 17 | 34.62 | 19.28 [17.60, 20.97] |
| [Combined](results/combined.json) | 12,000 | 6531 | 387 | 6290 | 146 | 16.88 | 22.18 [18.92, 25.43] |

Combined vision narrows the half-angle from 78 to 55 degrees, changes central position rounding from 5 to 20 mm and delays new sightings by 100 ms.
The test margin subtracts ten times the new failures from the old failures, in paired observations per 100 attempts.
Both lower limits exceed zero.
The intervals apply to the test margin.
Intervals throughout use the variance of matched differences across openings and a normal approximation.
They describe uncertainty under this simulator and distribution, conditional on the fitted players.
Stress tests and diagnostics are exploratory and have no multiplicity correction.

## What a look adds

All rows here use the new receiving technique and the same 12,000 standard openings.
Only the conditional column uses successful receptions as its denominator.

| Gaze policy | Received | Retained | Retained given reception | Quick control | Intercepted |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ball tracking | 99.38% | 97.86% | 98.47% | 97.90% | 0.21% |
| Random | 97.80% | 94.93% | 97.07% | 77.03% | 0.27% |
| One early look | 99.47% | 98.48% | 99.01% | 96.01% | 0.21% |
| Previous learned gaze | 99.59% | 98.95% | 99.36% | 95.87% | 0.20% |
| Revised learned gaze | 99.60% | 99.22% | 99.62% | 96.11% | 0.19% |
| Complete current information | 99.62% | 99.31% | 99.69% | 98.54% | 0.20% |

Revised gaze kept 163 more passes than tracking, a gain of 1.36 points [1.14, 1.58].
It kept 88 more than one early look, a gain of 0.73 points [0.57, 0.90].
Against the previous gaze using identical revised movement it gained 0.27 points [0.14, 0.39].
Under the original movement the earlier learned advantage over tracking was 1.99 points [1.42, 2.57].
The revised advantage minus ten times that earlier advantage was -18.56 points [-24.29, -12.82].
Even a perfect receiver could improve on the revised tracker by at most 2.14 points here.

An intervention turned off the pressure adjustment in both the learner and the tracker.
On standard starts, learned gaze then rescued 30 passes and spoiled 29, a difference of 0.01 points [-0.12, 0.13].
Under combined limits, it cost 0.48 points [-0.79, -0.18].
Knowing where the defender is helps only if the player can do something useful with that information.

### What changed in the player's decisions

The [movement controller](receive.ts) estimates direction from simultaneous sightings of the passer and ball.
It replaces this estimate with the line of observed ball displacement after the kick.
From the visible run-up and pass distance it estimates time available to accelerate and brake.
When a defender is remembered it can shift the requested boot position by up to 45 mm towards that side, deflecting the pass away from pressure.
After tactile contact it tries to move with the ball.
Neither the ball nor the foot is placed on the estimated path.
The motor and contact solver determine the result.

Before fitting, the [controlled test](results/gate.json) used the previous gaze policy on 3000 openings per panel.
Removing the early direction cue cost 418 standard retentions.
Using a fixed meeting distance cost 292.
Returning to the old chase after touch cost 63.
These interventions interact and should not be summed.
At the original receiver position, the visible run-up predicted the standard passing line to a mean absolute error of 12 mm.
Aiming directly at the receiver gave 631 mm of error.
A lateral change of up to 25 mm in the run-up raised the cue's error to 424 mm.
The alignment is unusually informative.

The [gaze policy](policy.ts) learns from paired action trials.
At each sampled decision, replay the identical past, try each shoulder and compare the final retention result with tracking.
Subsequent commands track the estimated ball in these training comparisons.
No teacher labels a correct direction, turn count or time.
The only reward is retaining the pass.
The approach and touch controller are programmed, and the gaze decisions are learned.
The model receives sight histories, uncertainty, motion and direction in the body frame.
It has no access to the intended kick, hidden defender, world seed, difficulty label or future event.

The [selection](results/selection.json) compared two shallow trees and a nine-tree forest after 529,968 practice rollouts.
The forest won for each of three independent fits.
The [frozen checkpoint](results/model.json) contains all three, with seed 127 selected before [validation](results/validation.json).
Their standard retention counts were 11,879, 11,906 and 11,876 on the same 12,000 starts.
Under combined limits they were 11,473, 11,613 and 11,531.
All three beat tracking on those two panels, though the advantage over previous gaze was less consistent.
Counting a replay under another fit as a new opening would overstate precision.

### Does the player use what it sees?

The revised player turned at least once on every standard start.
It averaged 2.79 turns, 1.77 per second before the contest.
The first turn reached 60 degrees away from the ball at 203 ms on average.
The last turn crossed the 60-degree threshold about 437 ms before first touch on average among scanned passes touched by the receiver first.
Average time with the ball outside vision was 171 ms per attempt, rising to 442 ms under combined limits.
The player saw the defender before the contest 11,084 times, against 1998 with tracking.
These are combined eye and head directions in a simplified sensor.
Do not turn them into a human neck animation or a target frequency.

The [feedback test](results/feedback.json) transferred gaze commands from unrelated passes.
The adaptive player gained 0.275 points [0.021, 0.529] over copied commands on standard starts and 3.725 [2.935, 4.515] under combined limits.
Removing stale defender memory reduced the learned advantage over tracking by 0.925 and 3.275 points respectively.
In the corrected control, a newly delivered observation still counts even if delayed.
See the [test correction](protocol.md#exploratory-attention-checks).

A clear limitation emerged when the unseen defender was reflected to the opposite side.
Among 3204 eligible pairs, the learner requested the opposite shoulder within 800 ms on 3182 empty looks and 3176 looks that found the defender.
The difference of 0.19 points [-0.04, 0.42] is inconclusive.
The [earlier player](../README.md#what-the-receiver-learned) was more selective on a related test.
The stronger receiver often searches both sides regardless of what it first sees.
Reward for possession alone does not ensure a human search pattern.

## Where the effect travels

The figures below come from the same frozen model.
Each stress panel has 4000 fresh starts.
The loss factor compares the two complete receivers.
The last two columns compare learned gaze with tracking using identical revised movement.
Intervals are in percentage points of retention.

| Change | Previous failures | Revised failures | Loss factor | Gaze gain and interval | Saved / spoiled by gaze |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Defender cuts across](results/cut.json) | 1940 | 303 | 6.40 | +9.325 [8.32, 10.33] | 415 / 42 |
| [Defender trails](results/follow.json) | 737 | 12 | 61.42 | +0.825 [0.53, 1.12] | 35 / 2 |
| [Short fast pass](results/fast.json) | 3293 | 211 | 15.61 | +1.70 [1.16, 2.24] | 95 / 27 |
| [Sprinting passer](results/sprint.json) | 1641 | 488 | 3.36 | +0.35 [0.02, 0.68] | 30 / 16 |
| [Slower gaze](results/slowGaze.json) | 1086 | 28 | 38.79 | +1.35 [0.97, 1.73] | 58 / 4 |
| [Off-centre approach](results/oblique.json) | 1275 | 260 | 4.90 | -0.30 [-1.02, 0.42] | 101 / 113 |
| [Opening cue concealed](results/concealed.json) | 1084 | 602 | 1.80 | +0.275 [-0.69, 1.24] | 201 / 190 |
| [Pitch rotated 180 degrees](results/rotated.json) | 1060 | 39 | 27.18 | +1.40 [1.00, 1.80] | 61 / 5 |
| [Retention extended to 1.2 seconds](results/longer.json) | 1267 | 23 | 55.09 | +1.625 [1.22, 2.03] | 67 / 2 |

Fast and off-centre situations were in the training mixture.
The cutting and trailing defenders, changed approach pace, rotation, slower gaze and concealed opening were absent.
In the fast panel the learned player even beat complete information by 1.15 points [0.52, 1.78].
The complete-information player feeds exact current kinematics to a fixed, fallible movement controller.
The reference can therefore lose to a partial-information player.
A large ratio based on a small number of residual failures, such as 12 for the trailer, is sensitive to a few changes.

### Does new match physics erase it?

A contact update on main changed 13 frames in two baseline clips of seed 55500002 after the defender reached the ball.
None of the 49 example outcomes changed.
The [reproduction helper](../study-engine.sh) now runs the original research and recordings with their published simulator revision.
A [separate replication](results/contact.json) tested the frozen players on the same 16,000 fresh starts under each of three revisions, with no retuning.

| 4000 starts per condition | Original solver at 252d4c4 | Boot changes at 3b386ee | Boot and ground changes at a3c46b2 |
| --- | ---: | ---: | ---: |
| Standard | 1054 / 37 | 1053 / 37 | 1053 / 37 |
| Combined limits | 2124 / 133 | 2121 / 133 | 2142 / 139 |
| Cutting defender | 1884 / 293 | 1886 / 294 | 1898 / 293 |
| Concealed opening | 1157 / 590 | 1157 / 591 | 1152 / 592 |

Each cell is previous failures / revised failures.
The tenfold test passed for standard and combined starts on each solver.
It failed for cutting and concealed starts on each.
At a3c46b2 the gaze advantage was 1.425 points [1.04, 1.81] on standard starts and -0.175 [-1.14, 0.79] with the cue concealed.
This tests the contact and motion components in a 2v1, without claiming transfer to the match controller.
The three versions share starts, so this replication has 16,000 independent openings.

### A slower first touch

On standard passes, the new gaze gave up 1.79 points of quick control relative to tracking.
Ball speed just after contact averaged 1.82 versus 1.42 m/s, with mean separation at 200 ms of 0.682 versus 0.673 m.
The tradeoff grew under combined limits.
Quick control fell from 97.87% with tracking to 60.52% with learned gaze despite better retention.
A centred boot with learned gaze recovered quick control to 96.97% but left only 92.91% retained.

A separate [follow-through test](touch.md) changed only the movement after tactile contact.
The receiver used the remembered line and its own boot position to estimate which way the ball would deflect before new vision arrived.
On 4000 new combined starts under a3c46b2, quick control rose from 2449 to 3247, an increase of 19.95 points [18.56, 21.34].
The change in retention was +0.425 points [-0.08, 0.93].
This is worth carrying into a larger trial.
The original results and replays above exclude this later adjustment.

## Reproduce

Use Bash, Node 24.13 or newer, Git history containing the three contact revisions plus 4cf477e for the match inspector, and tar.
Only fitting needs Python 3.12, uv and the [pinned packages](../requirements.txt).
Run `npm ci` for the type checks and offline browser test.
The HTML itself needs no installation.
Use a full clone or fetch the specific simulator revision named by the script if a shallow clone lacks it.
The scripts use temporary source exports inside ignored artifacts, leaving the checkout and shared simulation files alone.

From the repository root, run the following commands in sequence.
Replace `replay` with `all` to include data collection, fitting and model selection.
The next three runs reproduce the solver, follow-through and match cue comparisons.

```bash
source cloud/env.sh
lab=research/receiver-scanning
sub=$lab/anticipation
run_receiver_study() {
  if [[ -x "$HOME/.local/bin/agent-process" ]]
  then
    "$HOME/.local/bin/agent-process" run --name receiver-study --ttl 2400 -- nice -n 15 "$@"
  else
    "$@"
  fi
}
run_receiver_study bash "$sub/reproduce.sh" replay
run_receiver_study bash "$sub/contact.sh" check
run_receiver_study bash "$sub/touch.sh"
run_receiver_study bash "$sub/match.sh" check
node "$sub/replay.ts" --check
node "$lab/check-viewer.mjs"
```

Set `GAME_CHROMIUM` to the Chromium executable for the last command if the cloud default differs.
The [original reproduction](../README.md#reproduce) is independent.
Run the following separately to time both players on the original simulator.

```bash
(
  source "$lab/study-engine.sh"
  run_receiver_study node --single-threaded "$trial/anticipation/bench.ts"
)
```

The [CPU benchmark](results/bench.json) used an Apple M4 Pro, Node 26.15, 128 clips, 22 copies, 28,886 decisions and five timed repeats in alternating order.
The revised forest has 891 nodes and takes 27,013 bytes as compact JSON.
Median gaze inference was 0.755 microseconds per decision, compared with 0.637 for the original learner.
For 22 copies, median cost per simulated second was 0.086 ms for revised gaze, 0.226 ms including perception and memory and 0.301 ms including pre-touch movement planning.
The original receiver took 0.273 ms with movement.
Those loops replay identical three-object observations.
They exclude physical execution, rendering, post-touch recovery and searching a full team.

### Run history and seed allocation

The original study used disjoint blocks in 47000000-48203999.
The [protocol](protocol.md) and [follow-through plan](touch.md) describe the decisions and exact sample counts.
These ranges are reserved for this receiver study, independently of the passer timing workflow.

| Use | Starts |
| --- | --- |
| Development and movement checks | 55000000-55019999 reserved |
| Practice | 10,000 each from 55100000, 55200000, 55300000 |
| Selection and validation | 1200 and 2000 per condition from 55400000 and 55500000, spacing 10,000 |
| Standard and combined confirmation | 12,000 each from 55600000 and 55700000 |
| Eight transfer panels and extended retention | 4000 each from 55800000 through 55870000 at 10,000 intervals, then 55900000 |
| Feedback and donors | 4000 each from 55910000, 55920000, 55930000 and 2000 each from 55940000, 55950000, 55960000 |
| Contact replication | 4000 each from 56000000 through 56030000 at 10,000 intervals |
| Follow-through | 1000 each from 56100000 and 56102000, 2000 each from 56110000 and 56113000, 4000 each from 56120000 through 56170000 at 10,000 intervals |
| Match cue audit | 200 one-minute 3v3 recordings from 56200000 through 56200199 |

Data generation used one low-priority CPU worker per run and one fitting thread.
No GPU or paid service was used.
On this host the Node 24.13 and Python 3.12.13 rerun from collection through all main reports took about 8 minutes 30 seconds.
The original study took about 6 minutes 10 seconds.
The three-solver replication took about 115 seconds for 336,000 simulations.
Do not add the 22 benchmark copies or repeated fit evaluations to the number of independent starts.

## Recommendation

First test the direction estimate, braking distance and response to remembered pressure in a separate, mirrored 3v3 trial.
Preserve occlusion and use the character system's actual eye, head and torso constraints.
Vary approach reliability, include disguised passes and retain a ball-tracking control.
Measure early control, safety under pressure and the next action as well as retention.
The weights are tied to this movement, sensor and reward.
Keep them out of gameplay until the test demonstrates a gain there.
