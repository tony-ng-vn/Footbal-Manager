# What the runner did

The decision is in the [handoff](HANDOFF.md).
All distances are in metres and times in seconds.
Pairs compare the ordinary motor to the frozen brake.
The [summaries](held-out.json) are counts over the same 16 one-minute openings unless labelled development or free play.

## One change to the motor

[Reynolds on arrival and pursuit](https://www.red3d.com/cwr/steer/gdc99/) suggested measuring a stop and a continuing chase separately.
[Fajen and Warren on interception during walking](https://pubmed.ncbi.nlm.nih.gov/15330365/) motivated testing whether following the current sample leaves a moving target ahead.
[Research on online guidance](https://pmc.ncbi.nlm.nih.gov/articles/PMC6097582/) motivated separating a new visible threat from a stable pursuit.
These are design motivations.
No human speed, threshold or time constant was fitted to these studies.
The [earlier pace audit](../../receipts/pace-notes.md) motivated keeping slow exits, eligibility and a second interval.
The [shared sources](../../SOURCES.md) motivated scoring the actual pressured touch and explicit misses.

Every 0.05 s record each requested point even in flight.
Ignore drift until six measured velocities give five successive changes consistent with speed at most 6 m/s and acceleration at most 9 m/s^2.
This is evidence over the existing quarter-second approach horizon.
An abrupt jump immediately falls back to ordinary control.
If sideways speed exceeds the removable 2.25 m/s, keep the original request.
Otherwise add just the negative component of the latest target velocity along the current direction to the original closing speed.
That closing speed is the smaller of gap divided by 0.25 s and the square root of 2 times 0.8 times 9 times gap.
Clamp at zero and the existing facing-dependent ceiling of 3 to 6 m/s.
The existing 120 Hz vector controller, yaw, flight, collisions and contact path do the rest.
The speed law cannot see tactical action, player role, seed, ball, intended receiver or future coordinates.

## Development and rejection

The [initial failing check](red.log) measured 0.558 m of lag after four seconds behind a point moving at 2 m/s.
[Full radial correction](r1.json) reduced late error to 0.060 m but lost 16 of 32 previously received slow receding rolls while gaining four.
Removing positive correction, trying a body-radius threshold and then requiring plausible adjacent velocities each exposed a different failure.
The third version mistook a defensive target jump equivalent to 177.35 m/s for a moving object and requested zero speed.
The fourth lost a real pass.
The fifth required sustained movement but still lost a 2202 pass on both tape and live decisions.
The transverse speed guard restored that case.
The seventh version still lost 12 receptions on faster moving destinations.
The eighth removed added chasing speed.
An imminent-only ninth version gave no net improvement in useful arrivals.
The [feedback record](feedback.json) preserves every intervention and comparison.
Earlier type and reporting failures, including a missing hash import, were corrected before the freeze.

The six development openings had 40/203 to 40/211 quiet one-second returns and 6/40 to 5/39 quiet two-second returns.
On stock keys the counts stayed 40 and 6.
All 75 matched first-contact outcomes persisted, including four empty outcomes.
The 29 losses yielded 16 at risk, six entries, four assisted entries, five misses and five censored attempts in both arms.
The 1,037 original support starts gave 366 to 369 arrivals and 97 to 96 sustained arrivals.
Selection failed the general screen before validation.
The final algebraic simplification reproduced the development paths before the independent cases were opened.

## Fixed requests and physical execution

The engine used a 20 Hz private observation and command stream and six actual motor steps per request.
All command sequence digests matched on fixed tapes.
The intended destination's rate is its displacement since the last update divided by 0.05 s, including tactical jumps.
Intent supplies neither an explicit intended ground pace nor an arrival deadline.
Gap divided by 0.25 s is an uncapped demand proxy.
The requested mean uses planted steps after the heading cap.
Achieved pace uses all physical samples, including flight.
These means include restarts and exclude goalkeepers.

| Action group | Decisions | Point rate | Gap / horizon | Requested | Achieved |
| --- | ---: | ---: | --- | --- | --- |
| Support | 169504 | 7.593 | 13.785 to 13.803 | 3.017 to 3.024 | 2.760 to 2.761 |
| Press, cover or chase | 193106 | 7.290 | 10.313 to 10.329 | 2.944 to 2.946 | 2.625 to 2.624 |
| Receive | 8889 | 14.811 | 14.098 to 14.135 | 3.532 to 3.540 | 2.952 to 2.954 |
| Other | 12501 | 4.781 | 4.963 to 4.976 | 2.403 to 2.412 | 2.131 to 2.133 |

A small change to a point can leave a large distance to run.
Of 258659 planted support steps following a nonzero change of at most 0.10 m, 88218 stock requests reached the current heading ceiling.
For the brake these counts were 88141 of 258584.
When the actual remaining gap was at most 0.10 m, requested pace averaged just 0.063 and 0.073 m/s over 220814 and 214503 planted steps.
Of 169504 support updates, 51853 moved the point faster than a physical runner could travel.
The brake changed 9345 of 954342 planted support requests, 8694 after small steps and zero after a speed jump above 6 m/s.
All local corrections were reductions.
Future gaps and plant times changed, so the overall mean request could rise.
Among 1017024 achieved support samples, 146636 and 146086 reached 5.5 m/s, and only 284 and 260 reached 6 m/s within numerical tolerance.
Request saturation is a poor proxy for a sprint.

## Return counts and speed support

The raw test reproduces the unfiltered 1 Hz leg1-mix0 and leg2-mix0 counts from [the original script](../../receipts/pace-pressure.py).
The [independent recount](recount.json) agreed on all 88 combinations of 22 openings, two arms and two intervals.
No tracking files or filtered trajectories were added.
The ball must stay on the pitch and move more than 1 m per sampled second.
The outfielder must be over 5 m from the ball and at least 3 m from other outfielders at every sampled position.
The incoming leg averages 3 to under 5 m/s.
The next leg may be slow, with an anomaly ceiling of 10 m/s.
A return projects at most -1 m/s onto the incoming direction.
Quiet adds 20 Hz isolation, a prior settled side, no opposing touch, control change or interruption, and no restart throughout.
For motion-only scoring the original ball and whistle timeline stay fixed.
The [correction](correction/README.md) explains a rejected development pilot where a diverged ball invalidated the replay eligibility mask.
Live and contact branches always solve their own ball.

| Interval | Stock | Trial on own keys | Shared | Trial on all stock keys | Free live trial |
| --- | ---: | ---: | ---: | ---: | ---: |
| Raw 1 s | 167/1063 | 166/1059 | 1040 | 164/1063 | 184/1197 |
| Quiet 1 s | 80/582 | 79/577 | 570 | 79/582 | 79/588 |
| Raw 2 s | 119/489 | 122/488 | 486 | 120/489 | 118/512 |
| Quiet 2 s | 40/141 | 42/141 | 140 | 41/141 | 21/116 |

On stock keys the trial can change its first-leg direction.
Using the original axis instead gives 165, 79, 120 and 41 returns in the same row order.
The quiet one-second trial dropped 12 old entrants and added seven.
The quiet two-second trial dropped one and added one.
Quiet one-second returns went from 13.75 to 13.69 percent while eligibility fell.
Quiet two-second returns rose from 28.37 to 29.79 percent.
The one-second compact group went from 48/335 to 48/330 and the advanced group from 32/247 to 31/247.
The two-second results were 28/99 to 28/98 and 12/42 to 14/43 respectively.

| Quiet incoming speed in m/s | Under 1 | 1 to under 3 | 3 to under 5 | 5 to under 5.5 | At least 5.5 | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 s stock | 944 | 1403 | 582 | 101 | 168 | 3198 |
| 1 s trial | 944 | 1408 | 577 | 105 | 166 | 3200 |
| 2 s stock | 421 | 619 | 141 | 25 | 30 | 1236 |
| 2 s trial | 421 | 617 | 141 | 25 | 30 | 1234 |

Among the 582 one-second entries the original exits split into 80 back, 311 forward, 131 under 1 m/s and 60 across.
The trial's 577 split into 79, 308, 130 and 60.
At two seconds the two 141-entry groups split into 40, 65, 25 and 11 versus 42, 64, 26 and 9.
No trial first leg fell below 1 m/s on an original quiet key.
The share below that speed among all two-second windows still rose slightly.

## Same incoming stride

From each original quiet midpoint, restore all bodies, legs and point histories, then change only the focal runner's speed rule.
Stock matched all 103680 original 120 Hz subject positions exactly.
The brake altered a pace request on 52/582 and 17/141 entries, including 5/80 and 3/40 returns.
Actual outgoing displacement along the original line changed on 50 and 16 entries respectively.
No return changed classification.
Slow exits remained 131 and 25.
This check cannot improve by slowing the original approach.

Count a retreat in the requested point when it has fallen from its peak by at least the leg duration in metres, lies at least that far behind the midpoint and is behind the runner along the incoming axis.
Search until the first 20 Hz sample at or after the midpoint moving back at 1 m/s.
Such a retreat preceded 73/80 and 25/40 returns by median 0.40 and 0.45 s.
It occurred before the midpoint in 37 and 17.
One and 13 were already moving back at that threshold at the midpoint.
Among nonreturns, 115/502 and 15/101 also had such a target change.
Holding the last pre-midpoint point fixed through the second leg left 34/80 and 17/40 returns.
The diagnostic overrides later requests and cannot tell whether they were sensible.

## Courses and actual contacts

The [original](r8.json) and [fresh courses](fresh.json) include the signed start, time and velocity at entry, full path and misses.
For a controlled route, useful arrival requires 24 consecutive 120 Hz samples within 0.55 m with relative speed at most 1 m/s.
Times refer to the first sample of the qualifying sequence.
The fresh point approached at 2.3 m/s for 1.15 s and then stopped.

| Fresh course | Stock | Trial | Measure |
| --- | ---: | ---: | --- |
| Straight sprint | 1.183 | 1.183 | Time from rest to 5 m progress. |
| Both 90 degree chases | 1.008 | 1.008 | Time to at least 4.8 m/s along the new ray while closing. |
| Both 90 degree chases | 1.467 | 1.467 | Time to 5 m of progress, with 3.672 m/s relative closing speed. |
| Both 90 degree chases | 2.183 | 2.183 | Time to within 5 m of the moving point. |
| Approaching stop | 0.692 | 0.758 | First entry within 0.55 m. |
| Approaching stop | 3.900 | 2.250 | Ground speed at first entry. |
| Approaching stop | 1.825 | 1.358 | Time to sustained useful arrival. |
| Approaching stop | 1.460 | 0.531 | Maximum distance beyond the point. |
| Continuous head-on motion | 1.392 | 1.408 | Time until forward velocity reverses. |
| New threat behind the runner | 0.708 | 0.708 | Time until velocity reverses. |
| New threat behind the runner | 2.875 | 2.875 | Time to within 5 m. |

The original braking overshoot went from 0.815 m to zero, with useful arrival at 1.592 versus 1.000 s.
The mean distance over the four fresh moving routes went from 1.104 to 1.052 m.
Receding and crossing routes still missed useful arrival and retained about 0.64 m late error.
Neither sign of the fast chase reached the stricter sustained arrival condition in four seconds.
Both missed the unreachable 7 m/s target.
The alternating 0.04 m request still caused 0.416 m total travel in four seconds.
There is no general suppression of tiny movements.

[Paired roll outcomes](verification.json) include both mirrored sides, pressure and no pressure, four cue times, three offsets and five drifts.
Fresh first contacts split into 106 by the receiver, 28 by the defender and 106 without contact by 1.5 s.
The trial gave 142, 24 and 74 respectively.
Of 40 gains, 32 came from empty outcomes and eight from the defender.
The four losses all went to the defender.

Across the short team passages there were 214 pass strikes.
Three had a touch or interruption before the next decision, leaving 211 replayable releases with no missing checkpoint.
Switch all runners after release and score the first touch or strike through three seconds, the first interruption or the end.
There were 205 actual first actors and six empty outcomes in stock.
All 205 retained their actor, four outcomes stayed empty and two gained away-2 on the mirrored 9852701 pass by away-7 at 5.707520 s.
The median time difference for retained actors was zero and the largest delay was 0.067018 s.
A stable release requires prior settled possession with no intervening opponent contact.
Those 181 releases include 175 actual first actors.
A teammate first touch is an observable contact and does not guarantee continued possession.

## Support, loss and perception

The [signed anchor](signed.json) retains the 2201 home-6 prefix and private belief at tick 460.
The SHA-256 prefix is `495b75f92bc2b3a497bfdeb3c53cbdb483f6c80480fd9aa043fd3eae25cca673`.
The view is `9e3b2637f541256fb7c00d4716faa90826ee1d4ca34304e5fdc38455ba2405ef`.
The loss from home-10 to away-7 occurred at 23.983333 s, followed by a fresh cue and defensive request at tick 482.
Stock, replay and live trial all entered within 5 m in 0.267 s with a positive 0.555 m contribution versus staying at the last position.
Keeping the old request still entered in 0.333 s but produced no timely defensive decision.
The new command first added 0.05 m/s along the requested direction after 0.033 s.
By half a second the extra distance on the initial axis was -0.209 m in both arms.
A quick first response does not prove continuing progress.

A clear cue requires the runner's own fresh sightings of both winner and ball within 0.9 m of one another, with a 0.1 m advantage over the estimated nearest teammate or self.
Of 40 eligible real losses, 36 supplied a cue, 31 a later or simultaneous defensive request and 22 such a request within two ticks.
Thirty runners reached 1 m/s for 12 consecutive physical steps along that request and eight crossed from negative to positive velocity along it.
For 15 newly changed defensive commands we compared retaining the prior command.
Fourteen supplied a measurable extra 0.05 m/s within the available second in both arms.
One had no detectable response.
The maximum response time was 0.4 s and the maximum additional delay was zero.
All measured delay checks use corresponding trials, with explicit missing outcomes.

In 83167 away-6 kept the first touch at 6.051450896 s, tick 121, substep 0, fraction 0.174107, after the signed release switch at tick 95.
Home-2 at 9 to 11 s still reversed 171.455 degrees with 3.385 m and 4.256 m legs and minimum speed 0.247 m/s.
The remote contest excludes that particular example from quiet inference.
[2204 away-8](focus8/2204-away-8.json) still turned 174.407 degrees, and [2201 home-5](focus8/2201-home-5.json) turned 167.168 degrees across the two-second offer recordings.
Neither local switch changed the pace.
At tick 840 the former's support target shifted at 2.975 m/s, implied demand was 13.023 m/s, mean planted request 5.902 m/s and achieved mean 5.122 m/s.

A support start requires an active outfielder at 3 m/s or faster, at least 2.5 m from the point, within 45 degrees of its line, over 5 m from the ball and at least 3 m from every other runner.
Keep one second between scored starts per runner.
Count entry within 1 m of the original point in the next second before withdrawal or role change.
Separately look for five consecutive 20 Hz support samples within 0.55 m of the current point and 1 m/s of its motion.
On the trial's own starts there were 976 arrivals and 230 sustained arrivals in 2716 starts.
Of 2724 original starts, 2538 still passed the geometric and action screen and 2339 were selected at the same tick after the cooldown.
The [lost sustained arrival](support-check.json) was 9852700 reversed, home-8 at tick 1128.
The longest useful sequence fell from eight samples to one on the full recording.
Switching just home-8 a second earlier preserved eight samples on tape and with active decisions.
This exposure is a failure of the full replay and weak evidence against local braking at that instant.

## Coverage and physical limits

Central means the middle third of pitch width.
Count outfield player samples at 20 Hz with the ball in the field and no restart.
Goal side is relative to the current ball and the team's attacking direction.
The defending subset requires an opposing current controller.
These are occupancy counts and do not judge tactical quality.

| Outfield sample count | Stock | Same requests | Free live brake |
| --- | ---: | ---: | ---: |
| All | 375040 | 375040 | 372840 |
| Central | 220138 | 220119 | 215638 |
| Central and goal side | 146030 | 146005 | 142029 |
| Defending | 33860 | 33860 | 33840 |
| Defending and central | 20502 | 20497 | 20201 |
| Defending, central and goal side | 13786 | 13791 | 13412 |

All three arms stayed within 6 m/s, 6 rad/s and 9 m/s^2 of free vector acceleration within numerical tolerance.
The brake's matched arm had 2443810 free steps and zero excess accelerations, including 126134 free flight steps with zero change in velocity.
Of 90590 steps near possible body or post contact, 5032 exceeded the free acceleration limit with impulses possible.
Stock had 2446341 free steps, zero excess, 88059 possible-contact steps and 5031 such large changes.
The contact screen deliberately uses a conservative proximity bound.
It cannot identify the exact cause of every impulse.

The free live runs diverged in their first requests at median 1.95 s, range 1.75 to 3.55 s.
Their 90 losses provided only 35 at risk, 11 actual entries, 13 misses and 11 censored observations.
Free live support produced 999 arrivals and 239 sustained arrivals in 2881 starts.
The smaller number of free live two-second returns came with 116 eligible runs versus 141.
None of these free-running totals can certify safety or improvement at the same event.

## Reproduction files

- [The summary script](combined.py) rechecks both selected panels and pools exposure counts using the unchanged lab scorer.
- [The independent recount](recount.py) reads the raw pairs under `artifacts/phase1/pace` with the research Python environment.
  Each row holds time, original ball and 20 outfield positions.
- [The branch details](details.log), [verification](verification.json), [CPU ledger](cpu.jsonl) and [failure replay](failed-contact.mjs) record the controls and exceptions.
- The output folders validation and confirmation each contain normal and reverse subfolders with a JSON record per seed.
  They include identities, trajectory summaries, branch timings, signed starts, skipped cases and active comparisons.
  The paired raw files remain under the isolated checkout's ignored artifacts folder.
  The cumulative source patch excludes all generated outputs.
