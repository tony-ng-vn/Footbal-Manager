# Team 2. Is the runner chasing each sample of a destination?

Registered on 22 December 2026 UTC before measuring new results.
Work began at 08:06:56 UTC and stops no later than 09:26:56 UTC.
Limit all local compute to one shared low-priority slot, batches capped at 45 seconds and 145 CPU seconds overall including checks.
No new simulator, installs, external writes, GPU, browser or games longer than the first minute.
This is a research prototype against fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Keep the stock steering and all turn damping off in both arms.
The earlier lost contact is reproduced separately with its historical controller as a positive control for the assay.

## Inputs and one variable

Can a new pace along the existing requested direction brake for an approaching point without losing the opposite chase, a useful passing option or an urgent recovery?
Vary only the desired speed before the existing planted acceleration step.
Keep the 20 Hz private requests, turn, swing, approach planning, alignment ceiling, collision solver and repeated 120 Hz updates.
The motor may use only the requested points so far and its own state.
There is no commanded speed or deadline in Intent.
Report the intended target displacement per second, the implied gap divided by the existing 0.25 s horizon and the actual requested speed after the motor chooses an envelope separately from achieved ground speed.
No conclusions about the tactical speed the brain would have chosen had that field existed.
Do not re-aim the ball or lead the kicking plan a second time.

[Reynolds' arrival and pursuit](https://www.red3d.com/cwr/steer/gdc99/) distinguish braking at a point from chasing an object.
[Fajen and Warren's virtual walking experiments](https://pubmed.ncbi.nlm.nih.gov/15330365/) motivate a separate moving destination test, without borrowing a human parameter.
[Online control under changing target visibility](https://pmc.ncbi.nlm.nih.gov/articles/PMC6097582/) motivates checking a fresh cue separately from continued motion.
These are analogies, since a tactical point can jump or already include a forecast.
First try adding the observed radial speed of the point to the stock closing envelope, subject to the same heading ceiling.
Use the last pair of decision samples and no smoothing.
Record the next single intervention after each result.
Keep unsuccessful cases.

## Comparison

Use 83167 and 2201 for development, supplemented by 2202 through 2205 on the final development screen.
Use full teams on stock command tapes, paired by seed, tick and runner.
For the motion diagnostic keep the ball and eligibility context from the original passage and show both the new and retained entries.
For contacts and losses use the actual engine with the same pre-event state and an independent ball, first on replayed requests and separately with real brains.
Compare free-running outcomes separately beyond the first divergence.
Keep a hash of the 2201 home-6 prefix and private view at tick 460 from the earlier intent audit and verify an identical branch.
Use 83167 away-6 after release at 95 and home-2 from 180, and 2201 home-6 after the loss at 480 and before a fresh view at 482.
Include the later 2201 home-5 support or 2204 away-8.
A remote contest makes the original reversal a diagnostic only.

Use a steady sprint, both signs of a 90 degree moving chase, an arriving and a receding target, lateral travel, a near stop, small alternating updates, a new threat and an unreachable escape.
Keep at least one unchanged nonzero signed start.
Measure 5 m progress and entry into a 5 m radius separately, direction reversal time, closest distance, forward overshoot, entry within 0.55 m and useful arrival within that radius with relative speed at most 1 m/s for at least 0.20 s.
Count misses explicitly.
For both right-angle chases require 80 percent of the initial sprint speed along the outgoing direction and positive closing within two seconds.
Audit free vector speed changes against 9 m/s^2 times the step, zero force in flight, speed 6 m/s and turn 6 rad/s.
Separate possible player or post impulses from free acceleration.
Keep the full 5.3 m/s reception set with defender on each side including the original late central failure and wide misses.
Also challenge a moving receiving point.

Use the unfiltered leg1-mix0 and leg2-mix0 definitions from receipts/pace-pressure.py.
Measure all 1 Hz outfield windows with the original activity and isolation checks, incoming 3 to under 5 m/s and outgoing projection at most -1 m/s, including slow exits.
Also give quiet windows with prior settled control throughout, no opposing touch or whistle and full 20 Hz clearance.
Report all eligible counts, retained keys, returns on original keys, speed below 1 and at least 5.5 m/s, central occupancy and goal-side coverage separately.
Keep newly lost and gained contacts separate.
At each opposing change in settled control choose the nearest losing outfielder other than the prior controller on the last sample before the event.
Keep all 5 to 23 m chances over three seconds until regain, stoppage or end, including censored opportunities and misses.
Record already-near and far separately.
Require actual movement contributing to the 5 m entry, the private defensive request and a physical response after the cue.
Test a stale-request control.
Do not reward the ball moving toward a stationary runner.

## Selection and independent checks

Prefer a lower mean approach error on controlled moving arrivals, with lower overshoot and better sustained arrivals as cross-checks.
Screen for no lost stock useful arrival, sprint delay over 0.05 s, missed opposite chase, new lost clean or pressured first touch, free-limit failure or more than 0.20 s additional reaction or entry delay on the same real loss.
Require at least the stock eligible count and 90 percent shared key retention at both lengths, no growth in the share under 1 m/s, no reduction in useful support and no decline in assisted cover for a movement improvement claim.
Check both return lengths on original keys and native rates.
A pass requires an improvement on both with actual exits, without purchasing it by lost exposure.
A gain confined to a controlled drill can justify retaining an offline experiment only.
If none qualifies freeze the most informative safe alternative for falsification, label any screen it failed, and leave stock enabled.
These engineering screens are local choices, without population inference.

Use the original assignment in PLAN.md, team 2 at 9852000 through 9852999.
The first handoff used team 7's 9857 block, which also appears in reuse.
Do not reuse it.
The trial ledger, other phase 1 sources, experiment plans and handoffs show no overlap with 9852600 through 9852603 for validation and 9852700 through 9852703 for fresh confirmation.
Use one minute or less per opening, reversed ends and changed opposing plans.
Freeze before either group and do not tune on them.
Keep 9841000 through 9841099 untouched.
Preserve the original patches and feedback.
