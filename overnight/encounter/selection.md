# Final selection before any evaluation

Keep the initial [plan](PLAN.md) and add these measurement details.
No validation block has been generated or inspected at selection.
Use all 96 distinct starts exactly once as experimental units.
The two mirrors and all controls stay paired within the draw.
Repeats, order checks and renamed players are implementation checks.
Never interpret gait phase, the order of an experiment or the first subsequent event as learning.

## Pressure blocks

Use validation 9868500-9868531 and broad 9868800-9868831, each 32 draws with 16 conditions on each mirror.
The first group uses the staggered pilot distribution and the second uses its wider stress version.
Use the random draw order in starts.mjs.
The starting lane is 0.33 m plus or minus 0.016 or 0.070 m.
The starting distance is 4.24 m plus or minus 0.33 or 0.70 m.
The longitudinal offset of the second runner is independently signed with magnitude 0.78 m plus or minus 0.16 or 0.26 m.
Runner separation across the pitch is centered on 0.67 m with half-width 0.015 or 0.025 m.
Delay is independently drawn from 0 through 2 or 3 observation intervals per player.
The other parameters, pace, gait, speed and heading, follow the same code as development.
Draw each initial state before selecting a condition.

A is home-8 and B is away-8.
The two inside legs are anatomical counterparts.
The active condition uses each private controller.
The fixed comparison changes A only, requesting at tick 4 with the same physical admission.
Solo and aloneB remove the other runner.
Stride suppresses B's swing only, fixedSolo and fixedStride use A's fixed request, and passiveA suppresses A's swing only.
Opposite adds half a gait cycle for B.
Late and lateA replace the designated delay with six ticks.
FirstA and firstB make the first four camera frames unavailable while preserving transport lag.
Away, outward and inward rotate B about the measured initial root to a relative heading of pi, +0.020 or -0.012 radians before mirroring.
All preserve the incoming ball exactly.
Keep comparisons between ablations descriptive.

A draw earns primary credit only if both mirrors earn the same-condition credit defined in the plan.
For B opportunity require an unimpeded, complete B-only contact and the same actual start or continued stride in the encounter.
First contact in the actual pair is measured independently.
Also tabulate the stricter subset where both players reach on clean isolated deliveries with matching motions in both conditions.
An intervention compares a clean stride and active pair with A's decisions and entire pose record fixed and a real B touch at a different time or absent on stride.
Report how many of those include an actual launch by A.
Report exposure, attempts and no conclusions per side as well as the paired comparison.
Gains minus losses must reach 3 percentage points on all starts in each block.
The original common-clean and common-opportunity net must each be positive and longer-window net nonnegative.
An engineering pass could authorize replication only.
There is no claim of population superiority from a single net gain out of 32.

## Independent responsive challenges

Use return 9868600-9868615 and open 9868700-9868715, each 16 new draws.
They are separate feasibility probes outside the pressure gate.
The first varies the 2.75 m delivery and B's heading toward A from around 12.5 m away.
It varies lateral position, leg choice, stance and incoming speed.
Open the camera at tick 12 independent of any event.
Use ten conditions including A absent, B absent, stride, fixed B, openings at 0, 11 or 13, one tick of added delay or complete loss of sight.
The second varies a close ball and a facing runner around 3.5 m away with both cameras available from time zero.
It has five conditions including both single-player controls, B on stride and B blind.
The first contact may be incidental.
It cannot earn deliberate strike credit on that basis.

A responsive later action requires a real subsequent active toe hit in a clean exchange after a launch based on at least two deliveries captured after the other player's contact.
It must differ from stride, B must not launch alone and the relevant arms must be clean.
For open, require B saw the ball before the deflection and did not launch blind.
For return, report the stronger criterion that both deliberate transfers pass and separate the longer support check.
For open, report B's transfer, with the early incidental contact separate.
The small [deadline test](deadline-plan.md) is outside all four groups.
B's regular last observation decision stays at tick 13.

## Physical credibility

Keep the unchanged first-crossing solver and the achieved full-step displacement.
Record rejected splits and simultaneous entries explicitly.
Each raw invalid path retains its original output for diagnosis.
Use the earliest uncertainty from the full split chord, sixteen independent refinements near a 50 mm gap and the conservative non-boot limb sweep.
Preserve the first raw marker problem even when the refinement sees it slightly earlier.
For the incident selected surface, apply the original 2 mm accuracy test.
An occupied other surface, inward residual entry or a nonclosing sweep is an independent problem.
The time of an inward residual can precede the 2 mm time or exist without it.
Use the original 0.64 m root separation, opposing boot capsules and the articulated envelope censor in all scored runs.
No invalid or truncated run can receive transfer, clearance or responsive credit.
Report raw and credible counts separately.
Record the nominal result without the added ball and limb veto for sensitivity only.
Drawn boot triangle distances at selected poses diagnose presentation error independently of the model's 55 mm landmark spheres.
No corrective pose, impulse or filter is allowed.

Save starts, measurements, gaps and hashes.
Validate all selected and fixed primary trajectories by repeat, roster reversal and identity exchange with the same inputs.
Check the mirrors separately.
An audit failure blocks the affected claim.
Rerunning the same starts for a confirmation adds no draws.
Keep all failed checks and explain any measurement correction.
