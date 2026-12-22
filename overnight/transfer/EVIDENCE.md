# How to audit the measurement

Read the [result](HANDOFF.md) first.
This probe asks a conditional question about first contact, with the stock delivery imposed.
All distances and vectors in the data use metres, seconds and radians, except explicitly named millisecond fields.
The reported decimals identify simulation samples and do not describe measurement precision for a human foot.

## Establish the same input

1. [The archive check](archive.py) first verified all six full event files in the prior audit zip against their stored SHA-256 digests and the independent reference24 ledger.
   It verified the compressed cue files and compared the first 15 and 300 seconds of events with the previous sequence and arrival receipts.
   It retained [the opening events, original requests and pressure observations](original.json.gz).
   The patch includes the historical pins, without the large raw runs.
   See [the archive log](checks/archive.txt).
2. The normal stock import of match() produced the authoritative samples.
   A separate import graph added read-only taps after the motor, after the solver and at each fractional impulse before recoil.
   The observed game made the same calls to the unmodified players, referee and solver.
   Each public sample including intents, boots, events and coach changes was compared in order with the untouched run.
   Every emitted spin callback was compared separately.
   The stored 120 Hz motion matched every corresponding public root, heading, velocity, phase, motor support sign and swing.
   This is a checked reconstruction of missing substeps.
   The earlier archive did not contain every original substep or two anatomical feet.
3. The six 300 s comparisons matched 36,006 public samples, 215,345 emitted spin intervals and all six original event digests.
   A waiting restart or a stopped step need not issue a spin callback.
   See the checks for [83167](checks/original-83167.json), [2201](checks/original-2201.json), [2202](checks/original-2202.json), [2203](checks/original-2203.json), [2204](checks/original-2204.json) and [2205](checks/original-2205.json).
   Only the opening 34 s were stored at the finer rate.
   Their pass measurements and selector rows matched the short runs.
   There were 924 matched archived runner cue samples and 56 closing-defender observations.
4. The [receipt](receipt-2201.json.gz) stores exact velocities, headings and motor channels by player, positions at kickoff, 20 Hz requests and private observations, the ball before every step and the final endpoint, plus split states and impulses.
   It reconstructs root positions by the original per-step integration.
   The [round trip](checks/portable.txt) matched 29,062 positions, 1,320 steps, 11 physical events and the original measurements.
   A changed spin failed the digest check.
   Independently, substitution of spin into a decoded step failed the actual travel check.
   Removing later actions, public frames and the event list left the three cut results unchanged.
   See [the corruption and prefix checks](checks/trial10.txt).
5. First selection used the [prior sequence plan](../receipts/sequence-plan.md).
   Every pass strike by 30 s was retained, with up to four more seconds for stock labels.
   A name in a lead request only labels its intended recipient.
   The actual next event sets the endpoint.
   The first sampled pressure and the subsequent action are descriptive only.
   The same rule reproduced [the original selection](../receipts/sequence-selection.md).
   The [space](../receipts/space-notes.md) and [room](../receipts/room-notes.md) checks are why both the original destination and the actual runner path are included.

## How a pose becomes a measurement

The primary runner advances from kickoff without ball targets, contacts, future events, ID-based phase offsets, replay pose corrections or prediction of later roots.
Every actor has its own gait memory and locks.
The 120 Hz motor supplies position, velocity, facing and its achieved phase.
Body Lab's gait blends the measured speed and local lateral velocity with the original filter.
Turn rate uses wrapped changes in heading and the original turn filter.
Gaze comes from the current or last 20 Hz private sample and does not steer the boot.
For heading theta, forward is (cos theta, sin theta) and left is (sin theta, -cos theta).
The primary phase is the motor phase in cycles plus the existing weighted mid-stance shift.
The alternate clock advances by Body Lab cadence and its low-speed pivot.
Neither is an observed left or right anatomical phase.
There is no separate fitted backpedal recording here.

The stock boot is a 100 mm planar disc, normally centred 400 mm ahead of the root.
It has its own recovery, ankle displacement, swing velocity and contact-height rule.
Prepared speed can differ from its translation.
The match sign is insufficient to recover two support anchors, two ankles, a toe, heel, shoe orientation, effective limb mass or load.
The fitted test uses the four original 55 mm marker spheres from sampleBoots and the 110 mm ball.
It adds the ball radius once to bottom height to obtain the centre.
It never resizes a boot, moves the ball, shifts the root or derives a swing from a recorded hit.

The dry match travel step is evaluated on copies, including the existing vertical spin rounding.
All nine ball components matched the actual arrival endpoints on 6,538 original and 7,560 new queried pass intervals.
Maximum recorded endpoint error was zero.
Only the first and last portions delimited by the actual fractional events are used.
The marker velocity is its complete 3D endpoint displacement divided by 1 / 120 s.
The sweep uses the original relative crossing polynomial and the actual clipped length of the ball and marker paths.
A candidate is rechecked with the incident ball and standard strike function on a separate copy.
There is no use of that returned ball to forecast play.

Every active step checks both toes and both heels of all 22 actors until the first geometric discrepancy.
The first entry has priority even when another actor or another foot was expected.
A miss has a null timing error.
Negative deltaMs denotes an earlier encounter.
An occupied start gives a censoring boundary, never a new timed hit.
Ties, nonclosing contacts, interrupted paths and joint stock solves cannot count as equivalent.
To qualify, a unique closing entry by the stock actor would need to occur within 1e-9 s of the stock instant.
No response or control equivalence would follow from that alone.
Checks labelled conditionalReceiver, conditionalNamed, atStock and gapChange can examine a frozen endpoint beyond an earlier difference.
They are diagnostic only.
In particular the -10.513 mm conditional gap on the early response is outside its causal interval.

| Independently imposed start | Last stock step and fraction | Checked intervals | Closest actor marker | Velocity XYZ in m/s | Approach in m/s |
| --- | --- | ---: | --- | --- | ---: |
| Away 11 strike | 726 + 0.0944784405809191 | 162 | Away 6 right toe | -3.733214, 0.684158, 0.005520 | 1.169 |
| Away 6 strike | 1022 + 0.4158299305857621 | 56 | Away 9 left toe | 2.616578, -1.720962, 0.275333 | 2.657 |
| Away 9 touch | 1283 + 0 | 261 | Home 10 left toe | -2.366357, -1.367885, -0.908951 | 0.752 |

For a miss, approach is the projection of relative velocity along the marker-to-ball direction at the cut.
It is not an impact speed.
At fraction zero the listed velocity is the current motor step's slope.
Home 10's preceding incoming slope was (-2.793770, -1.607629, -0.484283) m/s.
Both share the same marker position at the boundary.
Home 10's single disc was already 2 mm inside its envelope at that step start.
The actual swept slopes, effective impulse velocities and the pre-recoil contact geometry are retained separately.

## Why some misses can be bounded

For fixed root, weights and clock, changing only the initial phase translates the cyclic sample coordinate by a constant.
Between adjacent fitted track knots the unlocked horizontal foot base and marker coordinates are affine in phase.
Idle uses its own unchanged time.
The pivot lift affects height only.
The sampler is evaluated at the union of adjacent steps' knots, including both sides of a cycle wrap.
On each such interval a linear projection, the norm of an affine displacement, or a sum of those terms attains its maximum at an endpoint.

A retained anchor has horizontal offset at most 0.124 m.
At release its initial offset cannot exceed that distance plus the maximum one-step unlocked base travel for the same phase shift.
The sampler multiplies this offset by a decreasing hold over at most 0.14 s.
The test takes the maximum allowed retained or decayed displacement over that history.
It permits any support yaw, adding the entire base-to-marker distance to the horizontal projection.
This deliberately allows more options than the actual fitted player.

For each clipped chord, project along the mid-chord root-to-ball direction.
At both clipped endpoints, subtract the interpolated maximum reach, both radii and the numerical allowance from the projected ball distance.
A linear sweep between endpoints cannot have a lower projection than both ends.
Dropping height is conservative.
A positive minimum excludes a hit for this actor and fitted motion across the entire incoming path.
A nonpositive value is inconclusive.
This is an analytic argument for the sampled model with a 1e-8 m outward numerical pad, without interval arithmetic or a claim about alternative actions.

| Player | Minimum over path, motor clock, mm | Minimum over path, native clock, mm | At stock, motor / native, mm |
| --- | ---: | ---: | ---: |
| Away 6 | 65.175 | 56.479 | 70.232 / 61.561 |
| Away 9 | 55.346 | 46.936 | 60.327 / 52.743 |
| Home 10 | -146.146 | -141.780 | -146.146 / -141.780 |

The 32 phase origins per clock produced no earlier entries for the three focal cuts.
The smallest sampled gaps were 276.202, 241.799 and 47.240 mm.
Scaling the speed supplied to the fit alone to 0.8 or 1.2 of measured speed kept the motor-clock bounds positive for both receivers.
The actual roots were unchanged.
Disabling retention left Away 6's primary gap unchanged and increased Away 9's to 301.563 mm.
Removing the side blend made the locked bound inconclusive.
With that forward-only blend the smallest gaps across 64 sampled settings were 46.386, 81.532 and 3.169 mm.
The same-setting grid applied one common shift across the roster.
The continuous argument concerns the original next actor independently.
It neither proves a universal limit for humans nor rules out a different instruction.
See the [phase grid](trial2.json), [bounds](trial3.json), [movement challenges](trial4.json) and [forward grid](trial10.json).

## Controls, exceptions and failures

A second geometric check minimizes the squared relative distance on each line segment.
It bisects the decreasing part 52 times to locate a first entry.
It agreed with the stock Body Lab polynomial on 1,949,376 historical and 1,940,136 new marker intervals, with zero observed time difference for the encountered boundaries.
The check shares the same input poses and chord assumption.
It is independent of the polynomial, but cannot validate the pose model or motion between 120 Hz samples.
On the five historical early entries the largest magnitude of re-integrated surface discrepancy was 0.0413 mm.
An entry is a chord-level observation.

| Adjacent stock contacts in 34 s | Historical | New |
| --- | ---: | ---: |
| Miss through endpoint | 218 | 215 |
| Same actor early | 2 | 2 |
| Other actor first | 3 | 1 |
| Already occupied at start | 22 | 0 |
| Simultaneous stock solve | 13 | 5 |
| Intervening interruption outside queries | 1 | 0 |

These adjacent pairs also include passive contacts and rebounds.
They overlap the pass set and cannot be added to it.
On 83167, Home 9 arrived 1,214.417 ms before the expected Away 8.
On a different cut, Away 3 arrived only 6.058 ms before its own stock touch.
On 9885801 with ends reversed, Away 9's right heel intervened 1,582.935 ms before Away 8.
No such entry was credited as the stock event.
The [original](results/original.json) and [new](results/heldout.json) records keep every result, including the reason for censoring, the earliest geometry, approach, spin and conditional diagnostics.
For a gap between two jointly resolved impulses the simple one-impulse transport is intentionally unsupported.

Relabelling the actors with a reversed roster, rotating by 0.731 rad and physically reflecting the frozen motion preserved all classifications in 774 historical and 669 new comparisons.
Reflection also transforms axial spin, swaps lateral gait channels and leg labels and reflects the actual fitted track, preserving its pivot phase.
The maximum gap change across these tests was less than 1.21e-14 m.
A fresh match with ends changed can yield different requests and is a separate test.

[Calibration against the previous two-boot trials](trial6.json) matched all ten first hits and two misses, including heels and opposite legs.
It also reproduced the original Body Lab ballStep result on each checked interval.
The two later near-case events occur 6.564 ms after their first impacts.
They are preserved in [the secondary record](inspection-check.json) without a claim of a validated continuation.
The [encounter failure](../encounter/FAULTS.md) shows why a later supported surface or different player matters even within one native interval.
The [contact study](../contact/HANDOFF.md) shows why a downward hit on a ground ball requires joint contact handling.
This probe stops before treating the result of a one-boot impulse as a new path.

### Reaction diagnostic

The actual receive commands on both focal receptions requested zero swing.
The optional arm used only a current receive request, a fresh private ball estimate and the existing receptionTime function.
At the first eligible estimate of 0.55 s or less, it tried the [previous Feet study's](../feet/follow-through/HANDOFF.md) cadence-based opposite-plant prediction and fitted leg overlay.
The three projected checks were 0.50, 0.55 and 0.60 s from the trigger.
This is a hypothetical controller, with no foot placement by destination.
A refusal was retained.
The forecasts for Away 6 at 5.40 s and Away 9 at 8.10 s both failed the gate.
The arm never received the original event time as a movement input.

| Seed and setting | Passes | Teammates | Named | Closing | Launched | Early |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 9885800 normal | 10 | 9 | 9 | 1 | 3 | 1 |
| 9885800 reversed | 7 | 7 | 6 | 0 | 2 | 0 |
| 9885800 plans exchanged | 6 | 4 | 3 | 1 | 1 | 0 |
| 9885801 normal | 11 | 6 | 6 | 0 | 1 | 0 |
| 9885801 reversed | 10 | 8 | 6 | 1 | 1 | 0 |
| 9885801 plans exchanged | 5 | 4 | 4 | 2 | 0 | 0 |

There were five opponent-first, three self-retouch and one late pass in the original sample.
The new sample had eight opponent-first, two self-retouch and one late pass.
Among in-window teammate arrivals, 35 of 36 historical and 37 of 38 new actors had a receive request.
The closest actual teammate in ordinary gait was still 177.385 mm clear in the original set and 116.155 mm clear in the new set.
Of the historical launches, one came too late to affect the shoe at arrival.
Three conditional gaps shrank, none grew, and the closest of the three stayed 23.313 mm clear.
On the new starts five conditional event gaps shrank, one grew and 43 stayed the same.
The sole early entry was in open space, with no gain under pressure.

In the [post-freeze audit](early.json) Home 6 had a fresh arrival estimate of 0.496950 s at 20.15 s.
The right toe entered on step 2495 plus 0.7438866930484908 at a relative approach of 1.359 m/s.
Bisection, reversing the roster with fresh IDs, and mirroring the measured physical motion gave the same time and the expected side.
The signed timing error was -38.280 ms.
The reflected result concerns this motion, without fitting a new swing in response to a label.
Withholding the receive signal from the arm alone removed that entry, with all stock root and ball inputs intact.
There was no earlier or simultaneous candidate.
The incident surface residual was -0.00227 mm and the normal's vertical component was -0.701.
Both fitted anchors were absent at steps 2478, 2484, 2490, 2495 and 2496.
The contact therefore gives no evidence about a usable plant, the joint pitch response or what the next player would do.

### Plant and presentation limits

The [inspection file](inspection.csv) has 228 rows.
Each row gives the original step, through-fraction, root, held observation, request, motor sign, fitted phase, virtual anchor, ball centre and the XYZ positions and velocities of ankle, toe and heel.
The sensor age is in seconds.
Use the input state at k, then add velocity times until / 120 to get the last supported point of each marker in that interval.
At a zero-fraction terminal row use the raw coordinates.
The [endpoint audit](checks/inspection.txt) reproduced 660 marker endpoints, including all 12 focal event markers, with zero observed difference.

Away 6's left anchor persisted over steps 708 through 714.
Its maximum planar heel movement from the first sample was 0.752 mm.
Both anchors were absent by the stock receipt.
Before the later loss Away 9's left anchor persisted over steps 1265 through 1280, while its heel moved 25.851 mm and its toe 4.560 mm from their initial planar positions.
The [stance study](../skinned/stance/HANDOFF.md) motivates separating a mathematical anchor, a rolling foot, the actual material near the ground and load.
These data contain no measured force.

The [baseline presentation](../watch/HANDOFF.md) was compared using its 400-sample opening and the original full-detail rig.
Contact events were supplied for the stock picture only.
A second run retained the footprint adapter without events.
A third disabled the adapter.
A fourth posed the independent 120 Hz gait with the original animator.
Only texture drawing was stubbed.
The ball's event XY and the displayed actor identity and location were checked at each impact.
Root interpolation and shoe deformation can differ between the 20 Hz view and the physical sampler.
The focal viewer roots differed from the transported roots by 0.148, 2.127 and 1.135 mm respectively.
The visual comparison does not drive the collision test.

[Nunome and colleagues](https://isbweb.org/images/conf/2003/shortAbstracts/NUNOME_223-236_SPO_E.pdf) examined sensitivity of impact kinematics to sampling and smoothing.
That motivates preserving the native displacement and its neighbouring intervals.
[Kurotaki and colleagues](https://www.jstage.jst.go.jp/article/jsmeshd/2017/0/2017_B-15/_article/-char/en) studied leg reduced mass and ball trapping.
That motivates reporting relative motion separately from any assumption about effective mass.
Neither study sets our decision threshold or calibrates the fit for these simulated players.
