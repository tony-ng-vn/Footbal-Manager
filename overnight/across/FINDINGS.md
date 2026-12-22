# A runner can drive a cross, but the new trigger lost playable passes

**Keep the timing change out of the match.**
The sighted rule drove a useful first touch on one of 32 fresh crosses in both mirrors.
The plant clock managed three.
No arm earned a second play on any of the 1,792 main frozen paths or 448 slower repeats.
A real second contact occurred in a narrow development case, after a kick requested before the first touch.
The next useful check is how the kick animation affects the supporting foot.

## What the runner actually did

On the same 8.04 m/s pass, starting the swing 50 ms later changed which surface met the ball.
Open lines 1-3 of the [fresh recordings](replay/fresh.jsonl.gz) for 9883509 Right.

| Action | First contact | Outgoing pitch velocity in m/s | Result |
| --- | --- | --- | --- |
| Continue stride | None | Unchanged by any boot | Missed by 165 mm. |
| Guard at 0.150 s | Right heel at 0.778 s | -1.32, -3.66 | The incidental contact sent the ball backwards. |
| Reserve or clock at 0.200 s | Right toe at 0.761 s | 8.93, 4.00 | The root advanced 1.425 m in 0.5 s and the ball was already 4.081 m away. |

This was a forward redirection, with no claim of possession or a successful pass to a target.
The toe proxy and shoe disagreed by +5.88 mm at impact.
The opposite support material moved 0.46 mm across the impact interval and 4.47 mm in the longer check.
The whole-plant near-ground motion bound was 86.14 mm, of which 83.32 mm came after the impact interval.

The named 9 m/s crossing shows the opposite timing preference.
A free roll from (2.14, 6.543) m crosses (2.14, 0.23) m at 0.75 s in the absence of a player.
Ordinary stride missed by 427 mm and the clock by 39 mm.
Reserve started at 0.150 s and struck at 0.73545 s.
The exit was (10.89, 2.18) m/s.
The root advanced 1.404 m over 0.5 s and the ball was 4.410 m away.
After the first 100 ms the nearest boot still missed by 891 mm.
The posed shoe intruded by 7.14 mm at impact.
Moving the line 0.42 m inward made the 0.200 s launch useful.
The wider line missed.
Holding the original launch fixed and changing only speed to 6 or 12 m/s gave clean misses.
At the mark a stationary boot deflected the cross at 0.7395 s with zero root travel.
The player running from the same nominal station had left the lane and missed.
The unmodified warm-up displaced the moving start by about 16 mm from nominal.

## What survived the freeze

Each entry counts a draw only if both anatomical mirrors passed.
The last column compares reserve with the patient clock on those same starts.
The final row repeats the 32 following starts with a dry roll adjusted to meet the same lane at the same nominal time.
It is a dependent sensitivity test.

| Delivery | Draws | Credible first with reserve | Forward with reserve | Of those, driven | Clock forward | Original forward | Stride forward | Gains / losses |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Validation cross | 16 | 3 | 1 | 1 | 0 | 1 | 1 | +1 / -0 |
| Fresh cross | 32 | 9 | 1 | 1 | 3 | 0 | 0 | +0 / -2 |
| Fast following | 32 | 14 | 0 | 0 | 1 | 0 | 0 | +0 / -1 |
| New 60 degree approach | 32 | 4 | 3 | 1 | 4 | 2 | 2 | +1 / -2 |
| Faster head-on | 16 | 10 | 5 | 3 | 5 | 7 | 5 | +0 / -0 |
| Following at 2.7 m/s | 32 | 20 | 11 | 9 | 10 | 2 | 2 | +1 / -0 |

On the fresh crosses reserve avoided wasted swings, with two failed launches out of four compared with 40 out of 46 for the clock.
It also rejected both clock-only forward gains at 9883517 and 9883521 despite predicting reachable passes.
The extra stance forecast was decisive.
Neither extra clock pair retained the longer support test.
Their right-side shoes were 16.35 and 8.39 mm clear of the ball at the recorded proxy impacts.
Restricting the comparison to starts where both arms completed both mirrors without a geometry or limb warning gave 1 versus 2 on 27 clean crosses and 3 versus 3 on 28 clean unseen starts.
The all-start gate remains primary.

On the new angle, the only gain over the clock, 9883725, came from continuing the ordinary stride.
The only driven pair, 9883731, also worked with the clock.
On faster following starts, 54 of 64 sides had no delivered position by 650 ms.
All 64 slower counterparts had at least two images.
The slower launch moved forward in order to preserve passage time, so speed and visual availability cannot be disentangled in that comparison.
The nominal support clock without XY values achieved 12 slower forward pairs against reserve's 11.
See [all seven arms, common clean comparisons and warnings](MEASUREMENTS.md) and the [registered decision](gate.json).

## A second touch is possible, with important limits

The [later-contact recordings](replay/second.jsonl.gz) start with the two mirrors of phase22 at 2.7 m/s.
On Right, the clock committed at 0.600 s.
The left toe made the same incidental first contact as ordinary stride at 0.897877 s.
The right toe struck again at 1.181655 s, 284 ms later, after a clear sample at 0.916667 s.
The achieved root travelled 1.427 m in the first half second.
The matched stride never returned and missed by 82.5 mm after the first 100 ms.
The mirrored interval was 291 ms.
Both contacts passed the short opposite-plant screen.
The first support released during the longer check and the second moved 5.76 mm on Right and 9.17 mm on Left over 58.3 ms.
The right-side shoe gaps at the two impacts were -5.95 and -6.50 mm.
There was no second decision.

This was one mirrored clock result among 96 phase and speed challenges on one previously inspected line.
The selected rule never earned it.
The clock repeated it in only six of 35 nearby conditions, including the centre.
Shifting initial X forward by 10 mm lost the right-side second hit and first support.
None of the tested changes in speed, pace or phase preserved both mirrors.
At 2.2 m/s a different pair of strikes was separated by 188 ms but lacked first support.
The 3.2 m/s development panel had two reserve sides whose first touches were too late to observe another half second.
At 4.2 m/s 14 of 48 reserve sides began with deep overlap and were retained as invalid.

For reserve, these are overlapping exclusions among paths that actually had a second raw impulse.
A quick repeat fails the time screen without establishing a solver error.
Geometry includes unresolved boot entries and overlaps.
A conservative limb warning censors the path without moving the ball.
The slow repeat had 13 such paths, eight with an early second and three with an early third, ten with either.

| Panel | Raw second sides | Early repeat | Geometry | Limb warning | Either plant failed | Time short | Credited |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Validation | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Fresh cross | 2 | 2 | 0 | 2 | 2 | 0 | 0 |
| Fast following | 6 | 4 | 3 | 1 | 4 | 0 | 0 |
| New angle | 2 | 2 | 0 | 2 | 2 | 0 | 0 |
| Head-on | 3 | 2 | 2 | 0 | 1 | 0 | 0 |
| Slower repeat | 13 | 10 | 10 | 2 | 5 | 0 | 0 |

The [full table](MEASUREMENTS.md) also counts paths censored before a second impulse, including three short passive records on slower repeats.
The named 3.2 m/s following stride illustrates a solver limit.
The first hit was at 1.557780 s, the residual entry at 1.557781 s and the recorded repeat at 1.558333 s.
Only the prefix before the entry is credible.
The original response still allows at most one applied impulse in a 120 Hz step.

## Why inspect the support pose next?

Across 32 distinct active forward trajectories in the five main panels, the median lower bound on support material motion over the full recorded anchor was 41.445 mm even allowing the entire shoe.
On the same foot and same time interval during ordinary stride the median was 0.190 mm.
All 32 paired bounds increased by at least 32.099 mm.
The support ankle, toe, heel and anchor records were identical for the entire two seconds.
For the 30 active paths with continuous near-ground coverage, 86.5 percent of the summed 3 mm band bound came after the impact interval.
On 9883414 the shoe left that band for three entire intervals on both mirrors while the plant ID persisted.
The incomplete band sums are null, with the [four factual recordings](replay/lift.jsonl.gz) retained.
At the lower following speed the separate 22 distinct active paths gave medians of 41.024 versus 0.197 mm.

A no-ball numerical check exchanged only the two recorded action mixtures and kick clocks, or only the two recorded boot arrays.
The support measurements followed the mixture exactly on all 32 plus 22 paths, including the missing coverage.
These diagnostic combinations were never used as playable motion.
The [paired bounds](matched-plants.json) and [pose comparison](pose-diagnostic.json) concern sampled triangles.
They cannot establish actual loading, slip against a force sensor or feasible human motion.
For fresh crosses, fast following and the new angle, no mirrored reserve or patient-clock forward pair passed both the longer support test and an absolute 5 mm shoe discrepancy screen.
The original scoring was unchanged.

**Next test.**
Check how the whole-body kick blend affects the opposing leg at fixed achieved foot landmarks, starting with 9883414 and 9883509, their matching strides and both mirrors.
Recheck actual shoe contact, full support movement, lift, release and the next landing together.
Reject a visual improvement that changes the frozen ball or hides lost support.
Only then compare a support-compatible runner on new independent deliveries.
No change to kick timing, ball response or gameplay is recommended here.

## Procedure and limits

The [plan](PLAN.md), [round-by-round feedback](feedback.json), [selection](selection.md) and [freeze](freeze.json) distinguish development, post-selection challenges and untouched tests.
The original trajectory and controller, continued ordinary stride, one request at 200 ms and the first legal plant from 200 ms were retained.
The added ready and guard clocks require two timely images but ignore their XY values.
Guard also tests support one tick beyond the nominal drive.
Reserve uses recent self travel, gait, a fitted local kick template and the last two delayed XY positions and ages.
It projects the closest sampled pass of the toe from 0.483 to 0.617 s after a possible request.
The ordinary plant requirement already checks 50 ms either side of 0.55 s.
Reserve checks it again shifted to the predicted instant plus 50 ms.
The policy never gets an exact ball velocity, opponent, future pose, key, result or post-commit correction.

The original controller declined the named side pass.
An earlier clock won eight and lost nine forward pairs on 23 named timing challenges, including a duplicated zero-offset case.
That tradeoff motivated a sighted alternative.
Three versions tied on six forward pairs in 72 random development starts.
Meet, reserve and centred produced 14, four and eight failed launches respectively.
The declared tie rule selected reserve despite two fewer active forward pairs.
In a 32-draw sensory challenge, losing the first two images or adding 100 ms of delay reduced eight forward pairs to two.
Never seeing, seeing only once or receiving stale images gave zero launches and matched ordinary stride on all 192 side trials.
All 48 interventions after commitment produced different observations and identical physical paths and decisions.

The same dry ground, spin, grip, inertia and swept toe and heel solver ran once per arm before scoring.
The ball came from a pre-drawn release, independent of realized body motion.
An audit inspected residual motion on the original chord and 16 shorter queries from the carried ball state.
The limb test used conservative articulated bounds.
Neither audit added an impulse.
The short support test tracks opposite material within 3 mm of the floor and at most 5 mm of horizontal excursion across the impact step with the same anchor.
The long check uses seven intervals.
Forward requires a closing supported first impact within 2 mm, exit X at least 3 m/s and greater than absolute lateral speed, and 0.5 m of positive running over the next half second without an early repeat or cutoff.
A later opportunity requires fresh impacts more than 100 ms apart, all boots clear by over 2 mm at an intermediate sample, both short supports, actual running and no warning or repeat through the later of first plus 500 ms or second plus 100 ms.
There is no requirement to direct the first touch forward to count a second opportunity.

A [single tracking start](match.json) used initial displacement and a teammate's preceding movement without an end point, named target or search for a hit.
All 14 laboratory paths missed.
The right reserve arm passed 1.933 m clear of the nearest boot.
Only relative geometry came from the match.
The assumed speeds, flat surface and observations are laboratory inputs.
No exact velocity or human play rate follows.
The [source notes](PLAN.md) and [provenance](REPRODUCE.md) explain the original references and method.

## Files and checks

The assigned [worktree]($EXPERIMENT_CHECKOUT) remains on fa0d8af with local unstaged work.
Use [across.patch](across.patch) alone on that clean base, or [across-increment.patch](across-increment.patch) on the verified timing tree.
Both [checked routes](patch-check.txt) reconstruct the same 29 changed files.
The increment adds only nine laboratory files.
The original checkout, archived programs, inputs, dependencies and pre-existing .entire were left intact.
There was no browser, graphics run, match change, publication or remote write.

The [55 targeted tests](tests.txt) and [five strike tests](strike.txt) passed.
The [development](repeat.txt), [challenges](repeat-controls.txt) and [frozen rerun](frozen-recheck.txt) reproduced the evidence byte for byte.
All 537,600 frozen physical intervals and 1,249 applied impacts were checked, including their remaining step time.
The [replay guide](REPLAY.md) covers 52 two-second recordings with passive controls, 12,532 frame endpoints and 40 impacts.
The [ledger](ledger.csv.gz) and full per-panel JSON Lines include misses, cutoffs and failed decisions.
See [reproduction](REPRODUCE.md), [checksums](CHECKSUMS.sha256), [corrections](CORRECTIONS.md) and [the resource receipt](RESULT.json) for exact commands, paths, versions, checks and elapsed cost.
Work began at 09:50:28 UTC on 22 December 2026.
The shared low-priority single slot admitted every numerical batch with a 35 s wrapper limit and a 31 s payload limit.
