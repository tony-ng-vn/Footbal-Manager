# Should a pushed receiver ask for a second touch?

**Reject the rule for gameplay.**
The player directed the same delivery into either lane on three of 32 new pushed starts, including two ordinary shoves.
The support check kept all seven supported actions from always requesting a swing.
It created zero new ones.
It avoided four primary and five contrary falls solely by declining attempts.
Against the same player staying passive, it still added five falls per direction.
No supported action followed a verified settled receipt.

This is a stationary 27-motor MuJoCo lab.
The first contact is identical across request policies within each start.
A push changes that contact physically.
The rule waits until the boot has already felt and released the ball, so it cannot establish that an early turn toward a pass preserves a first touch.
Recovery after a swing is a separate result.

## What a replay would show

[Plant and landing records](plant.json.gz) have four groups, indexed in [plant.txt](plant.txt).
[Receiving records](receive.json.gz) and [misses](misses.json.gz) have [their own](receive.txt) [indexes](misses.txt).
There is no rendering.
Times below are from launch unless marked from the push.

1. On final 9851802 the ball rolls in at 3.798 m/s, nearly straight, toward the right boot.
A shoulder impulse of (-0.284, +15.274) N s arrives at 318 ms.
The boot first touches at 418 ms and releases at 432 ms.
At 500 ms the left sole carries 703 N and the finite support margin is +74.4 mm.
The first motor difference is at 502 ms.
The right boot comes off the turf, clears the ball by more than 52 mm, then hits it again at 672 or 678 ms.
It lands at 798 or 800 ms.
The two requested lanes are +18 and -18 degrees.
The actual exits are +11.42 and -22.08 degrees, with 0.465 and 0.364 N s of added player impulse along the requests.
Both survive five seconds with maximum loaded travel of 27.61 and 27.35 mm.
With no swing the ball instead touches the boot again at 720 ms and stays against it for 112 ms.
This is an active redirection of a moving pass.

2. Reverse only that shoulder impulse and side on 9851802.
The boot still meets the pass at 418 ms, but the left sole now carries 10.7 N at 500 ms.
The selected rule waits, then declines at 550 ms.
The body recovers with 10.11 mm maximum travel.
Forcing the primary swing produces a +13.20 degree return, a second right-foot landing 636 ms after the push and a fall at 2240 ms after the push.
Forcing the contrary swing gives a convincing -17.90 degree return and an upright finish.
Its left plant travels only 9.74 mm in the first half second but reaches 57.64 mm by five seconds and crosses the limit at 2268 ms.
Reject the upright result.
Forcing a one-tick delay instead would have saved a valid primary return at +7.78 degrees, while the contrary attempt drags the plant 81.71 mm.
The denial sacrifices a real opportunity.

3. The selected rule also has its own upright failure.
On 9851803 the left foot sends the ball to -23.16 degrees.
The right sole travels 26.30 mm early.
The kicking foot lands at 648 ms from the push and the right foot returns at 836 ms.
The 50 mm threshold is crossed at 874 ms.
The right sole finishes at 69.97 mm versus 31.67 mm passive.

4. On reversed 9851804 the rule allows a delayed swing as the opposite foot gains load.
Both returns meet the angle and impulse tests at +14.21 and -6.44 degrees.
The first left landing is at 690 ms after the push, the right landing is at 986 or 976 ms and the body falls at 2046 or 2028 ms.
The prior, more conservative contact rule declined and stayed up at 25.10 mm.
The sole crossed 50 mm before the fall in both active trials.
The landing sequence establishes timing.
The cause of the fall remains uncertain.

[Detailed event records](examples.txt) include both sole histories, power, velocity, pressure and time.
The gzip files preserve 24 distinct trajectories across nine groups.
They include timestamps, player and ball pose and velocity, 27 motor torques and limits, differences from the same-pose neutral request, transforms, load, slip, impulses and the permission histories.
The same_motion field identifies independently repeated trajectories with identical full-state and command digests.
Each sample is a 2 ms interval start and stop times are exclusive.
The 120 Hz labels are for inspection only.
The 20 Hz keyframes, denser contact records and extra landing frames are rounded and unsuitable for restarting a solve.
The two sparse quiet controls distinguish a swing that missed a 3.63 m/s angled pass from a one-metre wide delivery that never touched the boot or triggered an action.

## What changed

Use the [registered protocol](PROTOCOL.md), [frozen initial version](initial.json), [feedback history](feedback.json) and [selection](frozen.json).
Only permission changed.
Passive EarlyBrace, Steer movement and steering, 75 kg body, torque limits, grip, shoulder input, 0.43 kg free sphere and the contact solve are unchanged.
The controller gets the already solved boot pressure, past opposite load and current and recent body state.
It sees no raw pass, future, seed, intended boot, grip, push or outcome.
Each permission is evaluated as its observations arrive.
The first actual request must reproduce its own timing live.
Identical requests at the same time for the same lane share a physical trajectory.
The 32 final starts required 140 distinct trajectories.
Five starts never produced an eligible decision.
There were 18 immediate, two delayed and seven denied starts under the chosen rule.
Each decision applies to both targets.

The first rule requires a projected center of mass within the opposite sole.
In quiet stance this misses by 60 mm.
A finite support approximation instead allows the kicking foot to return.
The center of mass plus velocity times the pendulum time constant must fit the opposite footprint expanded toward the other foot by the exponentially discounted distance between them.
This estimate assumes parallel footprints, constant height and a return to the old span.
The selected rule checks 20 N of current and recent mean opposite load over 40 ms, maximum recent chest inclination of eight degrees, and nonnegative finite support margin.
It uses the original 340 ms motor schedule and retries at most once after 50 ms.
If the opposite load now exceeds its recent mean at that retry, it uses the measured 250 ms quiet flight instead.
None of this changes the separate 35 percent body weight criterion just before impact.

[Hof, Gazendam and Sinke](https://pubmed.ncbi.nlm.nih.gov/15519333/) motivated the moving center-of-mass estimate.
The [Bit-Bots report](https://bit-bots.de/wp-content/uploads/2021/10/Praktikumsbericht.pdf#page=10) describes how a balancing objective can move the kicking foot off its path.
Their [stabilizer](https://github.com/bit-bots/bitbots_motion/blob/master/bitbots_dynamic_kick/src/stabilizer.cpp#L39-L60) has an optional opposite-foot pressure correction to the trunk, while their [kick engine](https://github.com/bit-bots/bitbots_motion/blob/master/bitbots_dynamic_kick/src/kick_engine.cpp) separates transfer, strike, return and lowering.
These informed the timing and decision checks.
I used total normal load only and left the trunk and swing untouched.
No ROS controller was run.

## Development and held-out controls

Eight development deliveries each had the original and reversed shove.
Each count below uses 16 pressured conditions, with the two directions on the same condition.
Both quiet straight demonstrations are one delivery and its reflection.

| Permission | Requests per lane | Added falls, primary / contrary | Supported, primary / contrary | Both directions |
| --- | ---: | ---: | ---: | ---: |
| Always | 15 | 2 / 1 | 4 / 3 | 3 |
| Delay every request | 15 | 1 / 1 | 1 / 1 | 0 |
| 1. Strict single sole | 2 | 0 / 0 | 0 / 0 | 0 |
| 2. Finite support | 5 | 0 / 0 | 2 / 2 | 2 |
| 3. One more check | 5 | 0 / 0 | 2 / 2 | 2 |
| 4. Loaded ground contact at decision | 7 | 0 / 0 | 3 / 2 | 2 |
| 5. Use quiet flight time everywhere | 10 | 2 / 1 | 4 / 3 | 3 |
| 6. Use it only on a retry with rising load | 8 | 0 / 0 | 4 / 2 | 2 |

The strict rule rejected the quiet straight positive control and every supported development strike.
The sixth version gained a genuine delayed primary action on the reversed 16.371 N s shove but lost two other actions versus always.
It won the registered development ranking and was frozen at 11:43:23 UTC.
The [eight validation cases](validation-stats.json) on grip 0.55 immediately failed.
Five commands produced no supported return, one added fall and two lost stable plants in each lane.
A fixed delay got one primary return the rule missed.
The [final panel](final-stats.json) is diagnostic only.

| On 32 distinct pushed starts | Requests | Powered | Directed | Supported | Falls | Stable under 50 mm | Median travel at 0.5 / 5 s, mm |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never | 0 | 0 | 0 | 0 | 3 | 24 | 10.78 / 20.12 |
| Always, primary | 27 | 9 | 4 | 3 | 12 | 9 | 12.69 / 74.89 |
| Always, contrary | 27 | 11 | 9 | 4 | 13 | 10 | 12.58 / 71.50 |
| Delay, primary | 27 | 11 | 7 | 4 | 11 | 12 | 10.91 / 63.05 |
| Delay, contrary | 27 | 10 | 5 | 3 | 12 | 12 | 13.10 / 62.34 |
| Frozen strict, primary | 6 | 2 | 0 | 0 | 4 | 20 | 12.67 / 20.66 |
| Frozen strict, contrary | 6 | 3 | 2 | 1 | 4 | 20 | 12.97 / 20.92 |
| Selected, primary | 20 | 9 | 3 | 3 | 8 | 13 | 12.67 / 56.77 |
| Selected, contrary | 20 | 9 | 6 | 4 | 8 | 14 | 12.54 / 59.78 |

- All 27 clean intended first touches were common to the arms.
The supported pairs were 9851802, 9851816 and 9851818.
The extra contrary action was 9851825 under a counterpush.
Four supported actions came from the right foot and three from the left.
The rule tried seven of eight mild, 13 of 16 ordinary and zero of eight near-limit shoves.
Two ordinary and one mild start worked both ways.
No evidence supports taking a near-limit kick.
Both the selected and the fourth rule made identical decisions across validation and final.
The more permissive retry bought no new success there and failed under the extra reversal.
- Versus never, the selected rule lost 11 primary and ten contrary stable plants and gained none.
The median paired changes were zero at 500 ms and +7.79 and +9.77 mm at five seconds.
Fourteen primary and twelve contrary starts crossed 50 mm after 500 ms.
Among the 20 swings per lane the opposite plant alone crossed late on eleven and nine.
All five added falls in each lane followed the kicking foot's return.
Two per lane followed at least two loaded landings.
A landing requires a flight of at least 40 ms and 10 mm clearance, touchdown and at least 20 N within ten samples.
Airborne displacement is recorded separately from loaded travel.
See [the landing and denial breakdown](final.diagnostic.json).
- Versus always, the selected rule gained four stable plants in each lane and lost none, but lost two contrary powered strikes and one contrary 500 ms lane result.
All eight stable-plant gains came from refusals.
Every supported hit had an identical immediate trajectory.
Both new delays failed to add one.
Versus delay, primary gained one supported action and lost two, contrary gained two and lost one.
All 48 mirrored arm and lane comparisons [matched](mirror-check.json).
Reflections and [reversals](reverse-stats.json) never increase the denominator.
- A directed strike must first meet the original motor, separation, contact, impulse and exit requirements.
The strike impulse, added player impulse and outgoing velocity must each fit the requested lane.
For half-widths of 6, 9, 12, 15 and 18 degrees, the selected primary supported counts were 1, 3, 3, 4, 4 and contrary counts were 1, 3, 4, 4, 4.
Two-way counts were 0, 2, 3, 3, 3.
Only 12 degrees counts for acceptance.

## Leave the ball, settle it, or play again

The permission check can withhold a swing.
It has no separate motor action to settle a ball.
Among the seven explicit final denials, six had a further contact inside 500 ms.
The remaining ball ran past on 9851815, travelling at about 3.08 m/s at 500 ms after contact.
That body itself exceeded the slip limit.
The five missing cues had no clean intended reception.
None of the 32 starts actually settled in any arm.

On a clean uninterrupted touch this rule decides 40 to 88 ms after release, with at most another 50 ms to retry.
The earliest verified 200 ms free interval ends 202 ms after the first release.
The normal decision therefore precedes confirmed settlement.
No raw ball speed or range is available to this player.

[The separate diagnostic](SETTLE.md) was registered after failure and [frozen independently](extra-freeze.json).
The four previous settled examples all involved outward deliveries and 22 to 26 N s lateral pressure.
Four new draws used outward passes of 8 to 11 degrees, each paired with an inward delivery of the same speed on the same body and shove.
These eight conditions are outside selection and the held-out count.
They are an intentionally targeted challenge.

- Passive settled three outward passes and zero inward passes.
Two of the three survived with stable footing.
Always lost all three settles and added two falls per direction.
The selected rule attempted four swings, preserving two settles by abstention, one with stable footing.
- A separate late arm waits for at least 202 ms with no felt pressure, subject to the same 250 ms launch deadline from first touch.
Six of eight conditions offered a late decision.
An unconditional late swing added two falls per direction.
Requiring support reduced late requests to two and preserved all three settled windows, but lost two stable plants per direction versus passive.
No command followed a completed settle and no arm earned a supported return in [this probe](settle.json).
- On 9851901, the left plant had zero load on both decision ticks.
The rule declined and the right-foot reception settled 462 ms after contact with 12.21 mm maximum travel.
An immediate swing instead sent the ball outside the requested lane, followed by a fall.
A later swing missed and also led to a fall despite the measured settle.
On 9851900, the loaded opposite foot allowed a swing that spoiled a stable settle without making a valid return.
Waiting until 850 ms from launch left the ball untouched and preserved its settle but dragged the right sole 62.94 mm.
Pressure alone cannot distinguish these outcomes.

**Next test.**
Keep the kick and passive recovery frozen.
On new matched passes, test whether a recent private estimate of ball motion and the time left for a supported landing justify a second request.
Keep a passive branch, an always branch and an actual late-action comparison.
Measure any newly retained settled receptions and genuine two-way gains, including failed landings.
If the experiment requires more time after receipt, isolate a changed request deadline as its own intervention.
A controller with the current deadline cannot wait for most of the observed settles.
No match change is warranted.

## Verification and reproduction

[The complete patch](brace.patch) starts with the previous patch byte for byte and adds 14 files in research/phase1/body/brace.
It includes all 30 experimental files against fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Its SHA-256 is 235c407d600f6621cfb4d440ff1e4ce864bdb81e1c624fad594b668e796b11da.
[The patch check](patch-check.json) applied it with strict whitespace checking to a fresh archive of the required baseline modules and compared every byte.
The previous two patches and frozen source hashes matched.
The isolated checkout is $EXPERIMENT_CHECKOUT on t3/phase-1-physical-balance-and-recovery.
HEAD remains the baseline.
No commits, branch changes, remote writes, installs, training, rendering or gameplay edits.
Other untracked work was left alone.

- [The record audit](verification.json) checked outcomes, the 12 degree rule against the sensitivity calculation, selected trajectory identities and five clean replay traces against the original portable data.
The clean join matched both final data and its diagnostic bytes.
The four suites passed on the clean archive, with [14 permission tests](clean-brace.txt), [10 second-touch tests](clean-touch.txt), [12 receiving tests](clean-body.txt) and [three footing tests](clean-footing.txt).
The separate match suite was outside scope.
The [test-first checks](red.txt) and [supplemental record correction](SETTLE-audit.md) are retained.
- [The timing probe](cost.json) reproduced the exact denied, immediate and delayed trajectories with the evaluator removed on both validation and final.
The controller p95 was 0.743 ms per 50 ms in each.
Including tactile collection raised it to 1.637 and 1.624 ms.
Twenty-two independent bodies cost 0.860 and 0.855 CPU seconds per simulated second, respectively.
This excludes interaction between players and uses the first simulated second.
- [The request log](requests.csv) includes every refusal, unavailable decision, changed start, real miss, time and paired outcome.
Its 1,100 rows represent policies and lane requests, including repeated controls.
Times are in milliseconds from launch except columns explicitly relative to the shove or touch.
The saved sensor records in [validation](validation.json) and [final](final.json) contain every eligible observation needed to reconstruct a decision.
[The first check](start.json) reproduced the prior receipt and found no reservation overlap.
[The extra check](extra-check.json) covers the supplemental inputs.
Coordination revision 38e33b92d94c68ce96c3c90715a6892daf056bcf had zero body orders, 17 completed physics orders and no open IDs.
- Work started at 11:25:36 UTC on 2026-12-22.
The [resource record](resources.json) covers 38 minutes through the final check at 12:03:35 UTC.
The 73 metered jobs consumed 172.303 CPU seconds, with a maximum of 13.408 seconds per job.
Each batch used the shared low-priority single slot and a 40 second wrapper.
The interrupted export had no metered completion.
I reserved another 10 CPU seconds for that attempt, for a total allowance used of 182.303 seconds against the 195 second ceiling.
The exact total including the interrupted process and launcher overhead is unknown.
Two shorter batches completed the records and passed all checks.
No conditional permission or physical result changed.

From the isolated repository root these commands only inspect saved records.
The local wrapper uses the existing environment and its spent budget.
Use a fresh allocation for simulation.
The patched source guide in research/phase1/body/brace/README.md includes the full sequence for independently reproducing each slice, joining results, reading costs and testing.

```bash
out=$PHASE1/body/brace
lab=research/phase1/body
bash "$out/run.sh" "$lab/next_touch/portable.py" "$out/plant.json.gz"
bash "$out/run.sh" "$lab/next_touch/portable.py" "$out/receive.json.gz"
bash "$out/run.sh" "$lab/next_touch/portable.py" "$out/misses.json.gz"
bash "$out/run.sh" "$out/audit.py"
```

The primary timing, scoring and analysis scripts are included in the patch.
The small exchange helpers [normal.sh](normal.sh), [hold.sh](hold.sh) and [miss.sh](miss.sh) list the exact replay cases.
All cases here are now spent, including the four extra angle pairs.
