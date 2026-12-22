# What held and what failed

All times below are measured on one physical clock.
There is no event filtering.
The baseline for this cycle is the [frozen parent](../full.patch).
Its earlier [comparison with the original support band](../RESULTS.md) remains separate.
The full lab patch remains rejected.
The sign conventions and predictions are in [PHYSICS.md](PHYSICS.md).

## 1. The shortest failure now passes

A ball already moving with a passive foot at 1 m/s needs no impact.
Dry turf and drag require a real pressure reaction if the foot cannot yield.
The [parent reproduction](bearing.json) matches the prior artifact byte for byte.
Its counts at 1, 2, 4, 8, 16, 32 and 64 cuts were 0, 1, 3, 7, 15, guard and guard.
It computed the load using free recoil and then clipped the foot, leaving 27.5574 micrometres of overlap even in the single interval.

The [frozen axial ledger](axial.json) and [raw one-boot observations](final-one.json) show the change.

| Motion at 1 m/s | End speed in m/s | End x in mm | Boot impulse in N s | Motor work in J | Boot hits through 64 cuts |
| --- | ---: | ---: | ---: | ---: | ---: |
| Locked rear stop | 1.000000000 | 8.333333 | 0.0193804413 | 0.0193804413 | 0 |
| 10 micrometres left | 1.000000000 | 8.323333 | 0.0193803296 | 0.0193803296 | 0 |
| 2 mm left | 0.993385620 | 8.305773 | 0.0165359503 | 0 within roundoff | 0 |
| Full free recoil | 0.993385620 | 8.305773 | 0.0165359503 | 0 within roundoff | 0 |
| Limit on unloading side | 0.993385620 | 8.305773 | 0.0165359503 | 0 within roundoff | 0 |

At the locked stop spin reaches 0.613125 rad/s.
The worst speed, position and impulse discrepancies against the 1 m/s continuous prediction are 1.34e-15 m/s, 1.91e-17 m and 1.21e-15 N s.
The signed energy balance closes within 8.57e-18 J.
At 0.2 and 4 m/s the loads are 0.019335738 and 0.020078935 N s respectively.
The largest position error across all three speeds is 6.25e-17 m.
At 10 micrometres the limit binds 5.019708 ms into the interval.
The internal impulse is 0.0116739864 N s, including the reaction transmitted to the ball.
Adding the pressure before and after the stop gives the total in the table.
The 1 mm clearance, fast outward motion, zero-motion and glancing miss controls receive no pressure or impact.
With one representable increment of initial clearance the carrying phase starts only at 3.01128 ns.
A slowly opening foot with a speed difference of 5e-7 m/s first separates and then closes under drag at 0.184870 microseconds.
Neither sub-threshold entry earns a touch.
The 0.05 m/s catch and its 2 mm partner have two hits through 64 cuts in both directions.

## 2. Two boots and one moving limit

All nine [dry schedules](final-two-ideal.json) agree with the [independent moving-stop calculation](stop.json) at 1, 2, 4, 8, 16 and 32 cuts, in both orientations and roster orders.
An internal mechanical stop is never counted as a ball impact.
The dry comparison replaces only free translation.
The [real flight](final-two.json) includes drag and gravity.

| A travel left in mm | Dry groups | Real groups | Dry final ball speed in m/s | Total carrier work in J |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 1 | 1 | 0.262000000 | 0.153532 |
| 0.1, 0.6, 0.660449 | 2 | 3 | 0.200000000 | 0.117200 |
| 0.662449, 1, 1.177115 | 1 | 1 | 0.120626151 | 0.0706869245 |
| 1.179115, 2 | 1 | 1 | 0.120626151 | 0 |

Peak dry errors over the six cuts are 3.94e-11 m/s speed, 3.29e-13 m displacement, 1.66e-12 s return time, 1.09e-12 s internal stop time, 1.16e-10 N s carrier impulse and 2.31e-11 J carrier work.
The unsplit effective-mass ledger has at most 4.45e-15 N s residual momentum and 7.16e-12 J loss error.
The permanently engaged pair dissipates 0.05296854 J, and the 0.1 mm example dissipates 0.0586 J.

At 0.1 mm the first free collision slows A to 0.058626151 m/s.
A reaches its travel limit at 0.707344397 ms while the ball is 43.85535 micrometres away.
Only the ankle responds there.
A catches the dry ball at 1.259860789 ms while B is already touching.
With air restored, A arrives at 1.259858897 ms but B is still 1.50109e-10 m away.
B closes 1.89116 ns later.
This extra collision has a measured opening, an incoming speed and a precise cause.
The [side-by-side record](dense.log) shows why merging small time differences would also erase a valid return.

## 3. The isolated force law

The separate [solver patch](solver.patch) keeps the reviewed interface for callers without a limit and takes an optional outward radial constraint for the experiment.
It is independently usable without the travel and pressure changes.
Its compression source is byte-identical to r9 and to the composite.
The first oblique check at r8 failed the restitution target four times with peak error 0.00901308 m/s.
Accounting for the previous carrier contribution before recomputing release brought the development maximum below 1.55e-11 m/s.
The [frozen challenge](direct-blind.json) uses 64 untouched starts from 9887700 through 9887763, two limit orientations and three stages.
It exercises 96 cases of positive drive work, 96 of braking and 192 zero reactions.

| Independent check over 384 solves | Maximum error |
| --- | ---: |
| Normal support impulse | 2.89e-15 N s |
| Rebound speed | 1.50e-11 m/s |
| Momentum | 1.43e-15 N s |
| Angular impulse | 4.69e-17 N m s |
| Inward post-contact speed violation | 1.08e-14 m/s |
| Outward motor speed violation | 6.25e-16 m/s |
| Friction cone | 4.01e-16 N s |
| Excess energy or tensile impulse | 0 |

The public driver tests also check an opposing fixed face, two opposed drives, a releasing limit, spin, work and a finite opposite support.
The existing opposite sliding stop remains covered by the patch tests, including the 10 m/s and saturated 80 m/s transverse cases.
The analytic shared speed at 10 m/s is 0.791896869 m/s.
These checks establish the local response on the sampled contacts.
They cannot establish whether the game's prescribed motion identified a feasible closed set.

## 4. What the collinear limit establishes

The [independent reference](limit.json) uses the original high-precision recurrence.
Two equal 2.5 kg boots moving inward at 4 m/s with a 30 mm opening and a 0.43 kg ball at -6 m/s have total momentum -2.58 N s.
Their ideal infinite series reaches 7.366562786 ms and -0.475138121547 m/s.
The candidate reduces restitution during real reloading starting at group three.
It reaches a shared final load after eight groups at 6.690148928 ms, about 0.676414 ms early.
Its final -0.475138117894 m/s differs by 3.65e-9 m/s and momentum differs by 1.98e-8 N s.
With actual flight there are nine groups and a final speed of -0.475192745 m/s.
All 30 ideal within-step collapse inputs finish with a joint reaction, with peak speed error 6.12e-8 m/s across splits and no guard.
Four other reference inputs change the number of encounters.
The reference preserves a distinction the approximation does not make.

At e = 0.315 the rigid sequence has 106 finite encounters, 56 in this interval.
The same pressure approximation still binds after eight.
At e = 1 both have four encounters inside, but their speeds differ by 0.006430 m/s.
These changes use one uniform global material per separate laboratory run.
No coefficient is selected by scenario in any patch.
The [raw comparisons](analytic.log) retain all three cases.

## 5. The fresh angled case rules out the caller

[Validation](VALIDATION.md) was specified before new starts.
The [freeze](FREEZE.json) preceded first use of the range.
For each start the public simulation and the instrumented one-part path agree.
A physical interval is always 1/120 s.
Cuts partition free integration while retaining the same ankle state, guard, swing budget, pressure history and boundary clock.
For each partition the experiment also rotates both axes by 180 degrees, reverses the roster and combines those operations.
There are no transformed output or callback-prefix mismatches and no exit-kind changes.
The table counts each canonical partition once.
The four transformed copies are not independent starts.
Drift is against the uncut trajectory within each arm and excludes throws.

| Panel | Starts | Calls including symmetry | Guard paths | Changed successful order or frame counts | Worst position drift in mm | Worst speed drift in m/s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Development pinches | 120 | 2880 | 0 | 6 | 0.00004558 | 0.00001211 |
| Named controls | 42 | 1008 | 0 | 6 | 0.006306 | 0.00053972 |
| Recorded steps including post | 7 | 168 | 0 | 1 | 0.00012982 | 0.00002774 |
| Fresh parent | 96 | 2304 | 4 | 52 | 1.40713 | 0.190417 |
| Fresh candidate | 96 | 2304 | 1 | 38 | 0.002205 | 0.00046609 |

The 96 fresh inputs are 48 paired starts, with identical input hashes across the two arms.
At 32 cuts the candidate clears the three parent guards on turf cases 9887032, 9887040 and 9887044.
Both arms fail angled 9887016 with the stop engaged.
The candidate has fewer changed comparisons overall, but 16 distinct starts show at least one changed sequence or fault against 13 for the parent.
Peak fresh spin drift is 0.07703 rad/s and peak time drift for matching actor sequences is 0.182 microseconds.
The two arms differ on 50 uncut output hashes.
The largest between-arm speed difference is 1.09657 m/s at the 2 mm angled partner of 9887019.
There is no independent trajectory truth for that change.
All input hashes, count changes and histories are in [comparison.json](comparison.json), [the parent](validation-verified-fresh.json.gz) and [the candidate](validation-candidate-fresh.json.gz).

### Shortest isolated cause in the failed start

At 2.058103155 ms in the uncut 9887016 case, A is exactly touching and the initial relative normal speed is about -5.14e-15 m/s.
The caller predicts a 6.275230179 ms pressure interval.
It estimates the mean and terminal changes separately, then delivers one recoil impulse at a calculated first moment on a rotating guide.
The predicted contact plane and the actual guided foot cease to coincide.

| Fraction of remaining interval | Signed A gap in nm | Cumulative A normal impulse in N s |
| ---: | ---: | ---: |
| 0 | 0 | 0 |
| 1/4 | 0.301018 | 0.00147853 |
| 1/2 | 2.46600 | 0.00298981 |
| 3/4 | 8.38581 | 0.00452329 |
| 1 | 19.96661 | 0.00607854 |

A positive terminal gap after an earlier load alone would not prove a failure.
Here the same trajectory evaluation continues increasing the compressive impulse between open samples.
At 256 samples all 255 adjacent pairs after the first sample are open at both ends with an increasing projected impulse.
There are 162 such pairs ending more than 1 nm open.
At the end both coordinate reconstructions give 19.966615 nm, and the last interval implies 0.99810 N of additional normal force.
The integrated gap grows at 9.556 micrometres/s there, versus 5.946 micrometres/s opening from the delivered velocity.
These force estimates come from independently recomputed prefixes of the solver's path.
No continuous force sensor is available.
The [dense evidence](dense.json) retains the full 4, 16, 64 and 256 resolution comparison.

With two cuts a subsequent A return at 4.191306728 ms follows a 0.71994 nm gap and closes at 5.91186e-5 m/s.
It is a genuine root of the computed path whose preceding separation is physically suspect.
At 32 cuts later returns repeatedly occur about 1.097 microseconds into a cut after openings near 1.4 picometres.
The canonical group sequence is 6, 8, 9, 12, 18 and guard after 24.
The identical motor sweep with 2 mm available finishes at 10, 9, 9, 10, 12 and 16.
No return was deleted.
The small apparent openings may fall below a real ball's deformation scale, but the current rigid geometry gives no license to transmit a force through them.
A follow-up should solve the signed displacement against the same curved boot path and carrier reaction used to deliver the final velocity.
A tighter tie rule alone cannot do that.

Five development third-foot starts change actor counts in six comparisons.
At 4 m/s, ratio 2 and a 30 mm gap, two cuts split one joint reaction into an extra group only femtoseconds later.
The named frame case has 14, 15, 15, 17, 15 and 15 groups.
The other changing named input is stock1160.
Recorded 9871850 step 42 changes from nine to ten at 16 cuts.
These observations remain unresolved, including returns separated by less than one femtosecond.
The [unfiltered witness set](witness.json.gz) and [24-group prefix](validation-candidate-fresh.json.gz) are retained.

## 6. Matches, support and real motion

In the archived 9871301 step 47 the parent gave 1, 2, 3, 8, 18 and guard.
The new solver gives one group at all six cuts.
At 0.440770097 ms away-4 closes and home-8 takes a simultaneous induced reaction.
The latter would be driven into renewed closure without its reaction, despite an initially opening rate of 0.002292 m/s.
It is already 7.17312 mm inside at this time.
The impact sends the ball downward at ground height.
Projecting the existing ground grip immediately carries another 0.000605403 N s through home-8 with no further credit.
This reduces x-speed spread from 0.00129754 m/s to 5.51e-8 m/s.
The private endpoint still intersects by 7.14691 mm.
The actual end-of-step yield leaves 7.01009 mm.
That is a failure of position even though the speed check is much better.

The [effective impact ledger](energy.json) assigns 1.338188357 J to the drive at the hit, 0.000897071 J while carrying the landing reaction and 0.000053263 J turning the guide afterward.
The total of 1.339138691 J leaves a kinetic increase of 1.049260946 J and net dissipation of 0.289877745 J, including subsequent free motion.
The initial impact dissipates 0.263010817 J and landing removes 0.001004974 J.
Vertical recoil in the effective impact law does not become a persistent vertical boot degree of freedom.
The [geometry report](geometry-candidate.json) includes a naive straight extension for comparison.
Its extra velocity change in this recorded case also contains the landing reaction.
The separated energy terms above supersede treating that whole interval as a free turn.

The former 9873724 post failure has 12 groups at each cut, including five frame contacts.
It no longer acquires a hit at 4.166667 ms.
The corrected observer still reports a positive pressure prefix of 8.88e-16 m, so exact continuous closure remains unproven there.
The [2203 and 2204 checks](bridge.json) recompose every recorded position, velocity and spin component between same-step strikes to within 1.74e-17.
Their separation times are 0.346898 and 0.308010 ms respectively.
Only the second flight lands.

The [archived match replay](match.log) starts at identical 83167 input hashes on both 1158 histories and then runs 72 independent steps through step 1229.
The two continuation branches preserve 18 and 35 raw touches with four episode starts each, the same counts as the parent.
Later state hashes differ, including step 1160.
The stock-prefix and r9-prefix histories are different experiments.
The observer reproduces the public result for every step and matches its own output at 32 and 128 observation samples.
These samples are observation resolution, not motor splits.
The two 12-second, 22-player openings on 9887900 and 9887901 include changed direction, profiles or team order.
They complete 1,440 steps each with eight and eleven raw contacts and eight and nine episode starts respectively.
This is short physical-path evidence, with no score-based selection.

The [motor controls](motor-candidate.json) compare the exact same starts as [the parent](motor-verified.json).
Each arm has four sprint starts, a bypass partner, both signs and both orders for 32 live runs of 78 steps.
No motor guard, order, sign or normalized trajectory mismatch occurs within an arm.
At 9887500 the approach begins at 5.89999 m/s and reaches 6 m/s.
Peak relative approach is 8.7 m/s and the closest player centres are 0.64 m apart.
The worst post-yield overlap drops from 9.73946 to 2.01147 mm and the count of steps beyond the 2 mm allowance drops from 41 to one on the canonical path.
There are still 88 touch records over 0.65 s against 101, with a measured peak of five in a 120 Hz time bin.
The bypass has nine on both arms.
The three remaining canonical central challenges have one, three and eight touches.
Only the centre-aligned start exceeds the 2 mm allowance, in all four transformations.
The captured player and boot histories are in the corresponding compressed motor files.
There is no claim that these bursts represent 88 distinct deliberate actions.

## 7. Controls and independent verification

- In the exact 1176 tape the old caller had transferred 0.0810471 N s across a 0.658495 mm opening.
  The frozen candidate has home-10 at 2.763773 ms followed by away-8 at 7.781290 ms.
  The earlier boot is 0.620605 mm clear at that second hit and receives no load.
- A moving support withdrawing at 3.8 m/s is initially opening, but the lone powered impulse would overtake it.
  Its induced 0.155398 N s load takes the final relative normal speed to zero.
  The faster withdrawal receives no impulse.
- With 0.9 ms remaining and a 1 mm blocking gap there is one strike and an opposing touch.
  With 6 ms remaining A can return 1.646112 ms after B.
  The 0.54 mm case returns 0.886000 ms after B.
  The independent turf pursuit returns at 0.900577 ms.
  The third boot in the named squeeze arrives at 6.674057 ms.
- A swept boot 50 micrometres before the whole-ball boundary touches at 5.005041 ms.
  The opposite ordering exits at 5.017630 ms without a touch.
  The active-passive, opposed, loose, miss, elevated and sliding controls are retained in [the named traces](validation-candidate-fixed.json.gz).
- The complete [serial regression](regression.log) passes 115 of 116 checks.
  The immediate strike and post return in the indirect restart occur in step 54 in both versions.
  At x = 52.325 m the expected stoppage still occurs.
  At x = 52.339 m play continues until step 67, where the carrier reaches its limit with the ball pressed against the rigid post at absolute x = 52.34 m.
  One direction requires ball x-speed at least zero and at most -2.0975 m/s.
  The reverse has the opposite signs.
  This set is infeasible with the prescribed carrier.
  The [new path](restart-candidate.json) throws explicitly while the [parent](restart-verified.json) continues.
  This is a gameplay regression regardless of the usefulness of the diagnosis.
  The next integration test needs a finite response in the carrier or body, including work and momentum, when the mechanical limit blocks a real contact.

## Observer correction

The first audit used the horizontal recoil vector as a full three-dimensional impulse.
An isolated caller pivot stores only x and y there.
That omission explains the large angular and momentum flags in the raw validation summaries.
The first pressure-speed diagnostic also compared the initial velocity to a later contact normal.
The original flags remain saved.
[The independent recheck](recheck.mjs) rebuilds the missing grip from incident surface slip, effective inertia and the normal impulse bound without consulting outgoing z-speed or spin.
It measures the normal at packet entry and requires identical public result hashes.
It replays the complete failed prefix too.

Across 265 unsplit inputs there are 1,275 boot groups and 145 induced participants.
Nine groups have a fixed face and are excluded from the boot-only momentum and torque residuals.
The [corrected audit](audited.json) has maximum residuals of 1.80e-15 N s and 1.84e-16 N m s respectively.
There is no positive passive energy excess or positive signed gap at impact or packet entry.
The largest measured initial outward pressure speed on fresh data is 8.64e-14 m/s.
The observer counts 18 strictly positive prefix samples across named, external and fresh inputs.
It retains sub-roundoff differences separately from the material failure in 9887016.
The standalone energy and impulse checks do not certify pressure delivery over the complete interval.

## Cost

Five short untapped timed batches per arm used cloned identical inputs, one warm-up and a single CPU slot.
Medians are microseconds per step.
The natural case is 288 calls per batch with the same 72 archived steps repeated four times.
There are 300 loose calls and 120 pinch calls per batch.

| Input | Parent | Candidate |
| --- | ---: | ---: |
| Archived motion | 40.320 | 37.929 |
| Loose | 0.536 | 1.059 |
| Pinches | 464.372 | 448.976 |

The candidate emits 927 pinch contacts versus 926.
The loose case nearly doubles in cost.
The small low-priority timing samples do not support a general performance claim.
[Parent](cost-verified.json) and [candidate](cost-candidate.json) carry all repeats and input hashes.
