# Can a square pass reach the runner?

The dry 11 m/s swing launches a stationary ball at 15.486 m/s and stops after 37.686 m.
The old estimate offered 40 m in 5.911 s.
The measured path reaches 18 m in 1.842 s, 30 m in 4.017 s and 37 m in 6.667 s.
The proposed estimate gives these first crossing samples and declines 40 m.
A runner can still meet that pass earlier.
A coach evaluating a particular space behind the defence needs the ball to get all the way there.

## Mechanism

[Reach](../../../src/small-match/perception/reach.ts) lazily samples the standard [impact](../../../src/physics/strike.ts) and [dry match turf](../../../src/small-match/turf.ts) at 120 Hz for a bounded set of boot speeds.
It interpolates distances at equal times and finds the first crossing by binary search.
Nearest-speed rounding incorrectly accepted 304 of 3,010 unreachable development marks.
Linear interpolation still accepted 136.
A third measured range corrects the curvature of the stop with speed.
The last five parts per million of estimated travel, at least five micrometres, are treated as uncertain because of interpolation, single-precision impact and substep timing.
This empirical allowance needs retesting if the turf, contact model or time step changes.

For an unreachable aim the receiver search includes the last moving part of the available lane.
It uses the existing 0.2 s recognition time and runner arrival estimate.
A defender beyond that lane can still run back to the last reachable point.
A missing route is excluded before scoring.
The estimate has no access to future touches, windup completion or the true trajectory of a ball already in play.

## Physical check

The gate requires zero predicted arrivals past rest and a time within 0.25 s on at least 90% of **all** measured reachable marks, including false negatives.
The reference is the first physical sample on or beyond the mark.
Each group uses 240 seeds, two headings and both a stationary square impact and a centred [match contact](../../../src/small-match/rules/contact.ts) inside a substep.
The latter retains the remaining fraction of that step, followed by an empty pitch through rest.
Each trajectory contributes twelve perturbed distances, eleven range fractions, the exact stop and six paired offsets on either side.
Marks within a trajectory are correlated.

| Frozen set | Timely / reachable | Predicted beyond stop / unreachable | False negatives | Worst accepted error |
| --- | --- | --- | --- | --- |
| Validation 9863200-9863439 | 20994 / 22476 | 0 / 12084 | 1482 | 0.01850 s |
| Final 9863500-9863739 | 21010 / 22468 | 0 / 12092 | 1458 | 0.02001 s |

On the final set the previous formula timed 13,792 reachable marks within tolerance and predicted every unreachable mark would arrive.
The new estimate gained 19,742 correct classifications or timings and lost 432.
It declined all 960 exact stops and 498 marks 0.05 mm before rest.
Within 1 cm of rest it timed only 3,198 of 4,656 reachable marks.
All 17,812 reachable marks farther away met the tolerance.
The extra random-distance panel timed all 9,688 reachable marks and rejected all 1,832 beyond rest.
Both sides of the separate one-micrometre probe were declined.
Including both extras gives 30,698 of 33,116 timely with zero false positives in 14,884 unreachable cases.

## Reproduction

Use Node 24 or later at the repository root, one command at a time.
The saved groups are for reproduction of this version only.

```sh
lab=research/phase1/reach
node --test --test-concurrency=1 tests/pass-reach.test.ts
node "$lab/deliveries.ts" audit
node "$lab/deliveries.ts" develop
node "$lab/deliveries.ts" stress
node "$lab/deliveries.ts" validate
node "$lab/deliveries.ts" final
node "$lab/contact.ts"
node "$lab/cost.ts"
node "$lab/prefix.ts" develop
node "$lab/prefix.ts" validate
node "$lab/prefix.ts" final
```

[Prefix](prefix.ts) compares each 15 s 11v11 passage with a second stream using the existing [swing meter](../../intelligence/stopping/release-time/power.ts).
Run the same script against the parent sources at fa0d8af to compare matching initial states.
The independent matches use 9863440-9863443 and 9863740-9863743 with reversed ends on odd seeds and a lower away press on each second pair.
Timing fields depend on the machine.
A local warm query cost about 47 ns versus 10 ns before.
In the eight independent passages, three of 32 pass strikes fell short of requested boot speed.
In the [controlled approach](contact.ts), delaying an 11 m/s request from 0.25 s to 0.35 s cut achieved swing to 7.5 m/s and range to 20.94 m.
Preserve the distinction between a reachable ideal strike, actual contact and a successful reception.
These short passages do not establish a tactical improvement.
