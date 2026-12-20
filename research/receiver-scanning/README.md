# Can a receiver learn to look before a pass?

**[One lost sighting in 11v11](full-pitch/README.md)**
The [interactive comparison](full-pitch/viewer.html) shows an unchanged run, a small adjustment and a switch from attack to defence that disappears on the next tick.
It uses private estimates from a recorded match and the original off-ball decision rule.

**[Transfer to the 3v3 footballer](integration/README.md)**
Independent gaze is now an option on the real player.
In [2816 matched games](integration/results.md) the frozen model did not establish a reception benefit over torso vision and ball tracking.
Gameplay still uses the original default.

**[Follow-up study on anticipation and first touch](anticipation/README.md)**
A revised receiver cut failures from 3254 to 94 on 12,000 new passes.
Most of the change came from estimating the pass before the kick and moving to meet it.
The benefit shrank when the starting positions stopped revealing the direction.
The original experiment below isolates gaze with the same receiving technique for everyone.

**Yes, in this 2v1 drill.**
The receiver learned when to turn and whether to check the other shoulder.
It earned one point only for receiving and retaining the ball.
On 12,000 unseen starts it kept 228 more passes than ball tracking and 124 more than one early look.
Most of the gain came after control.
The benefit reversed on rushed approaches and with several visual constraints combined.

**Use the perception design in further experiments and keep the weights out of the match for now.**
Only gaze was learned.
All five players used the same programmed movement and touch controller.
The result establishes a use for information in this drill.
It leaves open whether a player can also learn the receiving technique or transfer it to a crowded match.

## Watch one pass

Download [viewer.html](viewer.html) and open it locally.
The file includes all frames and needs no server, network or Python.
Select **Original gaze** for this experiment.
The default **Anticipation** view shows the [follow-up test](anticipation/protocol.md) with revised movement and gaze.

1. In the first example, choose **First look** and then **Key view**.
   The first turn finds nobody.
   The second picks up defender #3 at the edge of vision while #7 briefly loses the ball.
2. Choose **Memory**.
   Toggle **World** to compare the last sighting, prediction and uncertainty with the defender's actual position.
   The player tracking the ball has no defender measurement.
3. Choose **Touch** and **End**.
   The learned player requested a 25 mm shift across the pass.
   The ball left the contact at 1.11 m/s versus 1.34 m/s for the centred target.
   Both players controlled it, but only the learned player kept it.
4. Choose **Next** for the same kick with the defender on the other side.
   The player sees #3 on the first turn and skips the opposite look.
   The third example shows a loss.

The six original examples use validation seeds, including changed conditions.
The outcome charts use separate evaluation starts.
[replay.ts](replay.ts) builds the offline recording from simulator output.
No recorded trajectories feed a decision.

## Five players, identical openings

The [main report](results/standard.json) counts every opening once per arm.
Received, kept, quick control and intercepted are percentages of all 12,000 starts.
Kept after receiving uses each player's own receptions as the denominator.

| Gaze policy | Received | Kept | Kept after receiving | Quick control | Intercepted |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ball tracking only | 83.60% | 70.88% | 84.79% | 76.68% | 6.67% |
| Random command | 62.43% | 49.22% | 78.83% | 42.63% | 11.10% |
| One fixed early look | 83.68% | 71.75% | 85.74% | 76.36% | 6.59% |
| Learned gaze | 84.16% | 72.78% | 86.48% | 75.60% | 6.55% |
| Complete current information | 84.33% | 74.66% | 88.54% | 78.78% | 6.51% |

Control requires a touch followed by over 0.2 s with the ball below 12 cm, within 85 cm and moving less than 1.6 m/s relative to the player.
A reception needs a strike, a subsequent receiver touch and control within one second of the touch.
Retention requires control 600 ms after initial control without another player's intervening touch.
An interception means #3 touched the ball first, even if #7 recovered it.
Quick control allows 350 ms from first touch.
The horizon is 4.5 s.

The learned player gained **1.90 percentage points** over tracking (paired 95% interval 1.33 to 2.47) and **1.03** over fixed (0.55 to 1.52).
Against tracking it saved 716 attempts and lost 488.
The [audit](results/audit.json) found 9,768 starts where both players received.
The learner kept 8,589 of these and tracking kept 8,344, a difference of 245.
The other starts contributed -17.
This breakdown is descriptive because inclusion depends on both outcomes.

First-touch quality was mixed.
The learner achieved 9,072 quick controls against 9,202, with mean ball speed after first contact of 1.78 versus 1.71 m/s.
Mean separation 200 ms later was 0.725 versus 0.723 m.
These means use only observed contacts and available follow-up samples.
Clean receptions increased by 0.35 points with an interval from -0.03 to 0.73.
The learner had 14 fewer interceptions and 189 fewer defender controls.

## What the receiver learned

A turn starts when a shoulder command takes gaze at least 60 degrees off the ball.
A return requires getting back within 30 degrees before either contestant touches it.
Only the evaluator uses the true ball bearing.
Times below use actual rotation and observations.

| Gaze policy | Turns per start | Turns per second before contest | First onset | Last onset before first touch | Ball unseen per start |
| --- | ---: | ---: | ---: | ---: | ---: |
| Random | 2.95 | 1.60 | 0.270 s | 0.390 s | 0.484 s |
| Fixed | 1.00 | 0.57 | 0.168 s | 1.540 s | 0.050 s |
| Learned | 2.00 | 1.14 | 0.212 s | 0.886 s | 0.100 s |

First onset averages starts with a turn.
Last onset also requires that #7 touched before #3.
Tracking and complete information requested no shoulder turns.
The learner turned on 11,732 starts, with 15,521 of 24,001 turns beginning before the kick.
Of 23,824 returns, 23,697 involved actual loss of ball visibility.
Mean time from crossing 60 degrees to returning within 30 was 0.180 s.
The [turn histogram](results/audit.json) shows that 23,687 of those 23,697 lost just one 50 ms image.
An 80 degree turn barely takes a straight pass beyond the 78 degree peripheral limit.
This is a material limitation when interpreting the learned timing.
The [literature review](references.md) explains why these counts and durations cannot be read as human match rates.

**Where to look.**
With #3 initially hidden, the first choice was correct on 5,023 of 10,026 immediate looks.
In a separate [reflection experiment](results/probe.json), only the hidden defender and its facing changed.
In 3,337 eligible pairs the initial observations and choices were identical.
By 800 ms, #7 checked the opposite side 62.63% of the time after an empty view and 9.05% after seeing #3.
The paired difference was 53.58 points (51.76 to 55.41).
The evidence is strongest for choosing the next look.

**When to look.**
In [4,000 paired changes of run-up](results/challenge.json), changing the passer gap from 1.25 to 2.55 m changed 226 opening commands and 1,666 commands at 200 ms, all before the kick.
The learner took a second look by 800 ms more often on the short approach (72.20% versus 49.95%).
Its retention gain over tracking was -1.60 points on the short approach and +3.80 on the long one.
It reacted to timing cues and sometimes reacted poorly.

**What mattered.**
Before the contest, the learner had seen #3 on 10,730 starts against 3,748 for tracking.
The [audit](results/audit.json) found that copying another start's gaze commands reduced retained receptions from 8,734 to 8,199.
Choosing the side randomly when the model requested a turn produced 8,232.
One randomly timed look produced 8,367.
When both players lost access to unseen defender tracks, the learned advantage fell to -0.46 points (-0.98 to 0.07).
With lateral adjustment disabled it fell to -0.37 (-0.78 to 0.04).
The [independent touch sweep](results/technique.json) still found a gain with half the standard adjustment, but the interval included zero at twice the adjustment.

Memory estimates also deteriorated with age.
For unseen defender samples up to 200 ms old, mean position error was 0.26 m versus 0.37 m for reusing the last sighting.
At 200 to 600 ms it was 0.90 versus 1.34 m, and beyond 600 ms it was 2.35 versus 2.94 m.
These are averages over frames.
The uncertainty ring is a heuristic scale that grows with age, without a calibrated coverage probability.

## Where it transfers and fails

Each row uses 4,000 fresh starts, matched across all five players.
Intervals show the learned retention difference in percentage points relative to tracking.

| Changed condition | Tracking | Fixed | Learned | Complete | Difference and 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Defender cuts across](results/cut.json) | 48.25% | 50.98% | 52.65% | 54.33% | +4.40 [3.23, 5.57] |
| [Defender trails](results/follow.json) | 81.80% | 81.00% | 81.23% | 80.45% | -0.58 [-1.36, 0.21] |
| [Shorter, faster pass](results/fast.json) | 18.13% | 18.08% | 17.33% | 19.15% | -0.80 [-1.61, 0.01] |
| [Slower gaze](results/slowGaze.json) | 69.70% | 70.78% | 71.95% | 73.70% | +2.25 [1.33, 3.17] |
| [Sprinting passer](results/sprint.json) | 59.13% | 60.10% | 58.85% | 62.08% | -0.28 [-1.15, 0.60] |

The unfamiliar defenders aim 170 ms earlier or 150 ms later on the projected path.
The faster pass also starts closer, so its two effects cannot be separated here.
Even the complete-information player's first contact left the ball moving at 6.07 m/s on average on that panel.
The learned player lost to the fixed look on both fast passes and sprinting run-ups.
Complete information is a reference with the same imperfect technique and can also lose.

Slower gaze produced only 110 turns reaching the threshold and five returns with loss of the ball.
At 280 degrees per second, one 200 ms request turns only 56 degrees.
An [additional test](results/probe.json) removing only peripheral defender samples reduced the slow-gaze benefit by 1.88 points (0.86 to 2.89).
Counting only large turns misses useful peripheral sampling.

The [sensor test](results/sensor.json) repeated another 4,000 starts under five settings.
Gains against tracking were +2.05 points with the original sensor, +3.08 with narrower vision, +0.25 with coarser detail and +1.58 with 100 ms delay.
Combining a 55 degree peripheral half-angle, a 20 mm central grid and the delay produced **-2.55 points** (-4.10 to -1.00).
The combined setting reduced absolute retention for both players.

On [6,000 new starts](results/challenge.json), the learner beat a validation-selected fixed pair of opposite looks by 2.18 points (1.38 to 2.99).
Skipping the second look when #3 was already known narrowed the gap to 0.70 (0.02 to 1.38).
Against the original single look, the gap was 0.57 (-0.10 to 1.24).
That repeat supports a benefit over tracking, with less certainty about the size of the advantage over simple rules.

## How the experiment works

[drill.ts](drill.ts) sets up a stationary ball, one passer, one receiver and one independently reacting marker.
A seed fixes the opening, target line, swing and defender settings.
Standard passes start 9 to 14 m away with up to 1.25 m of lateral variation.
The [evaluation](evaluate.ts) checks kick time and speed across arms.
Players can subsequently alter the contest through shared physics.

1. [Perception](perception.ts) samples positions at 20 Hz.
   The central 30 degrees on each side use a 5 mm grid.
   Peripheral samples out to 78 degrees use a 200 mm grid.
   Objects outside the field provide no measurement.
   The combined eye and head direction turns at up to 400 degrees per second toward a target within 105 degrees of the torso.
   The numbers are experimental assumptions.
2. [Memory](perception.ts) estimates velocity from sightings, rolls the ball forward and projects runner movement for up to 500 ms.
   Ball and runner tracks expire after 850 and 1,500 ms respectively.
   The learner also remembers which sectors it checked recently.
3. [Attention](policy.ts) chooses one of three requests every 200 ms until own contact.
   It may direct gaze toward either shoulder or track the estimated ball.
   Nothing requires a turn or a return.
   The [controls](attention.ts) track continuously, draw a random request at each decision, look right once at the start, or observe all current positions and velocities.
   Only the explicit complete-information arm bypasses the visual limits.
4. [Intention](players.ts) uses the receiver's own motion, starting position, touch sensation and tracked objects.
   It moves toward the estimated pass and aims up to 25 mm toward perceived pressure so that contact can deflect the ball away.
   The movement can fail.
5. The shared [motor](../../src/small-match/movement.ts) and [contact solver](../../src/small-match/rules/contact.ts) run at 120 Hz.
   Gaze has no direct effect on impulses or scoring.
   The ball travels independently.
   The true scene is available to the simulator, sensor, evaluator and replay.
   The learned policy receives no world seed, future event, unseen position or exact time to arrival.

### Why train at all?

The [pre-training check](results/gate.json) ran 12 controls on 5,000 fresh starts after development.
One early look gained 1.16 points over tracking (0.58 to 1.74).
It saved 139 and lost 81.
Locking lateral adjustment reduced that difference to zero, with one win and one loss.
Steering in the intended direction beat reversed steering by 10.36 points.
A late look lost 2.32 points and holding gaze away lost 63.90 points against tracking.
The [protocol](protocol.md) records failed approaches, decision rules and seed ranges.

### Training and uncertainty

[Collection](collect.ts) uses deterministic resets for one step of policy improvement.
At each visited decision, replay the same history, change one 200 ms command and track the ball thereafter.
The target is the difference in final binary retention between a shoulder request and centre.
The only practice return is possession.
There are no demonstration labels, rewards for seeing a defender or scan schedules supplied to the learner.
In evaluation it can make a different decision at every step.

[Scikit-learn](fit.py) fit 365,144 action comparisons from 401,144 plays on 18,000 starts split across three independent practice runs.
The scorer uses 11 features expressed for each candidate side.
It chooses centre if neither side has a positive estimated benefit.
A positive tie goes right, which explains the preferred first side when both are unknown.

The [validation comparison](results/validation.json) used the same 3,000 starts for each fit.
Constant, depth-four tree, depth-six tree and nine-tree forest retained 6,384, 6,369, 6,515 and 6,538 of 9,000 plays respectively.
The depth-six tree missed the 0.25 point simplicity margin by half a success.
The forest won narrowly.
A recurrent network was unnecessary to answer this question with explicit memory.
Its relative performance is unknown.
[Validation](validate.ts) also checked the TypeScript scorer against Python on 7,770 sampled rows per model family.

The [saved models](results/model.json) from seeds 17, 41 and 73 retained 8,765, 8,734 and 8,757 on the same 12,000 test starts.
Validation chose seed 41 before confirmation.
Averaging differences within each opening gave +2.05 points against tracking (1.54 to 2.56) and +1.18 against fixed (0.76 to 1.61).
[Intervals](stats.ts) use the paired sample mean plus or minus 1.96 standard errors across openings.
They describe scenario variation conditional on these fits.
Three runs give limited information about retraining variance.
Secondary comparisons and follow-up probes are exploratory, with no multiplicity correction.

## Reproduce

Use Bash at the repository root.
The work began with the match primitives at `d09dee4`.
The reproduction scripts use Git and tar to export simulator sources from `252d4c4` to a temporary folder under ignored artifacts.
That revision reproduces the original models, results and recordings exactly.
Use a full clone or fetch the revision printed by the helper if a shallow checkout lacks it.
Gameplay imports none of the study.
Use Node 24 or newer.
Run `npm ci` in a fresh checkout if you want the optional type and browser checks.

```bash
source cloud/env.sh
lab=research/receiver-scanning
node --test "$lab"/*.test.ts
node "$lab/replay.ts" --check
(source "$lab/study-engine.sh" && node --single-threaded "$trial/bench.ts")
```

Use `replay` for all deterministic reports from frozen weights or `all` to also repeat collection, fitting and model selection.
Training uses `uv`, Python 3.12 and the [pinned CPU packages](requirements.txt).
The first install needs network access or a populated cache.
The script writes to `artifacts/scanning/` and byte-compares results to the committed files.
It stops if the pre-training checks fail.
The benchmark is separate because wall time varies.

```bash
mode=all
if [[ -x "$HOME/.local/bin/agent-process" ]]
then
  "$HOME/.local/bin/agent-process" run --name receiver-reproduction --ttl 2400 -- \
    nice -n 15 bash "$lab/reproduce.sh" "$mode"
else
  bash "$lab/reproduce.sh" "$mode"
fi
```

To exercise the offline HTML in Chromium, set `GAME_CHROMIUM` to the local executable if it differs from the cloud default.
Run `node "$lab/check-viewer.mjs"`.
Use `node "$lab/replay.ts"` without `--check` only when intentionally rebuilding the embedded frames and results.

### Cost and integration

A local CPU run on an Apple M4 Pro took about 134 s to collect all three practice sets and 5 s to fit all candidates.
The [benchmark](results/bench.json) measured a median 0.68 microseconds per gaze decision for the selected 943-node, 28,143-byte model on Node 26.15.
For 22 independent copies, the medians were 0.078 ms per simulated second for inference and 0.242 ms with three-object sensing and memory.
This excludes physics, rendering and searching through 21 other players.
No GPU or paid service was used.

The [handoff](HANDOFF.md) covers the boundaries for the match and character sessions.
The drill has a predictable ground pass, fixed approach axis, known identities, one effective boot and no occlusion in the receiver sensor.
Verify that vision and movement remain useful in rotated, crowded 3v3 situations with the actual rig constraints before reusing a policy.
