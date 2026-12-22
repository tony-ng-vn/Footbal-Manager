# What happens before the player loses support?

Keep the original [recovery step](../../body/recovery.py).
The [ankle feedback pilot](README.md) gained two recoveries on familiar pushes.
On fresh pushes, it saved H16 at lower grip and lost H9 at normal grip.
Both were backward diagonals with different strengths and onsets.
Both controllers recovered one of eight fresh backward pushes and 15 of 24 fresh pushes overall.
The [paired measurements](measurements.txt) include every quiet case, failure and cost.

The saved browser baseline agreed with all 36 corresponding Cloud classifications, including two quiet cases and ten protected lateral pushes.
This comparison checks the original controller only.
Slip and torque values differed by up to 1.68 mm and 0.065 Nm respectively, allowing for rounding in the Cloud table.

## When did the feet unload?

The [short diagnostic](rock.py) used only previously examined development inputs.
It matched each 32.3 N s lateral push with an additional -8.1 N s fore-aft component, at 712 ms, in both lateral directions.
Both grips had quiet controls.
An edge loses load when it carries less than 1 N while the sole still carries at least 20 N.
The first time either sole drops below 20 N ends the initial period of double support.
These force thresholds do not establish geometric lift or airborne motion.

| Original controller | First absolute chest pitch rate of at least 5 deg/s | First toe load loss on either loaded sole | First sole below 20 N |
| --- | --- | --- | --- |
| Backward diagonal | 0 ms | 0 ms | 8 to 10 ms |
| Lateral | 14 ms | 12 to 14 ms | 4 to 6 ms |
| Quiet | None through 350 ms | None through 350 ms | None through 350 ms |

Time zero is the first solved sample after impact.
The 2 ms samples cannot order the initial toe unloading and the sudden backward rotation within that tick.
The lateral controls recovered despite earlier sole unloading.
Duration alone does not explain failure.

## What reached its limit?

In B+85 at 350 ms, the raw ankle balance request was -54.31 Nm.
The controller limited it to -25 Nm and added it to the left and right joint feedback torques of -53.51 and +25.87 Nm.
The motors delivered -78.51 and +0.87 Nm, both within their separate limits of +/-120 Nm.
The ground reaction was (-176.76, -73.50, 923.11) N with the left heel loaded.

In B+40 at 200 ms, the actual left motor reached -120 Nm.
The balance request was -21.62 Nm and the joint feedback was -112.17 Nm.
Subtracting joint feedback from the clipped torque gives -7.83 Nm.
This explains why the earlier trace's corr column can be misleading.
Use the reconstructed balance term in the [short measurements](rock.txt) for this distinction.

## Can the trunk slow before unloading?

One short intervention added damping to the trunk pitch motor when the original step was active and both soles had carried at least 20 N on the previous solve.
It used only measured joint velocity outside a 0.1 rad/s deadband, with gain 12 Nm per rad/s, at most 20 Nm extra, and the same motor limit.
The first pair was discarded because damping before step activation changed the initial state.
The corrected comparison used 20 short runs with matched starts and eight further backward runs to examine the interior samples.
This was a feasibility check without a five-second recovery evaluation.

At 6 ms all four backward cases showed less absolute trunk joint speed.
In B+85 the speed dropped from 0.961 to 0.295 rad/s while whole-body pitch momentum changed only from -4.330 to -4.322 kg m^2/s.
At 4 ms all four had higher speed, and at the first unloading sample three had higher speed.
Double-support duration was unchanged.
These readings show a transient change in one joint, with no evidence of a lasting balance benefit.

## Reading rock.txt

The case key gives backward (B), lateral (L) or quiet (Q), signed lateral direction and grip in percent.
The event row gives pitch-rate onset, left and right toe-loss/heel-loss/unloading times, then baseline and damped double-support duration in ms.
A dash indicates no event and 350 ms is the observation cutoff.
The next two rows report baseline and damped normal and tangential pitch impulses, measured momentum change and residual in N m s, then signed joint velocity, chest rate, pitch momentum and peak added torque.
Interior rows at 2, 4 and 6 ms report joint velocity in rad/s, chest rate in deg/s, pitch momentum in kg m^2/s and added torque in Nm for each controller.
The @ rows report time, chest angle in degrees, rate, pitch momentum, normal and tangential moments, raw and limited correction, joint feedback pair, motor torque pair, ground force XYZ and each sole's heel and toe load in N.
The @200 row starts at the raw correction and ends after force XYZ.

Use the Cloud environment and single-thread exports in the [pilot instructions](README.md).
The command below replays ten pairs including the interior samples.

```bash
nice -n 15 taskset -c 0 "$py" -B "$P/rock.py" | diff "$P/rock.txt" -
```

## Did the ground actually add backward rotation?

Yes, in these four backward cases.
The [momentum audit](audit.py) used a fixed point at the pre-push center of mass.
The shoulder impulse alone added -3.79408 N m s of pitch momentum in each case.
During initial double support the tangential ground force produced a larger backward moment than the normal force opposed.
For B+85 over 8 ms, the normal impulse was +0.26469, the tangential impulse was -0.75253 and gravity contributed -0.00195 N m s.
The model's pitch momentum changed by -0.63773 N m s after the shove.
The difference of about -0.148 N m s was large enough to warrant investigation.

The audit sums rotational momentum from each body's world inertia and orbital momentum from its velocity and offset.
It checks that sum against the subtree result at matching times.
It transforms each contact's forces and torques to world coordinates and checks the total against the projected constraint impulse.
Ankle armatures remain in the mass matrix and have zero direct projection onto the free root's pitch axis.
They can still affect the motion indirectly.

The [audit output](audit.txt) separates two contributions to the change in momentum as body segments move.
U is the change from advancing the pose with the updated velocity held fixed.
B is the continuous geometry contribution over the tick, estimated from the initial velocity and independently checked with central differences.
Their difference explains the discrepancy to within 2.5e-14 N m s in the recorded runs.
The implicit velocity correction and equation errors each projected to at most 1.6e-9 N m s.
The discrepancy also appears in a contact-free replay of B+85.

Each 8ms row compares identical starts and recorded motor commands held over the same physical time.
The pairs give external pitch impulse after the shove and the unexplained difference before geometry correction for 2, 1, 0.5 and 0.125 ms steps.
NT gives normal and tangential contributions at the finest step.
The first B-85 line uses the original 10 ms of double support, so use its 8ms row for convergence.
At 0.125 ms the four grounded residuals are 0.0071 to 0.0092 N m s in magnitude, under 2 percent of the corresponding external impulses.
Those external impulses remain negative, from -0.541 to -0.376 N m s.
Changing resolution also changes contacts, so the sign is more reliable than the precise size.
The refinements are diagnostic copies and do not establish five-second recovery at any other resolution.

The max line follows the check indices 0 through 14 in audit.py.
Use the same Cloud environment as above.

```bash
nice -n 15 taskset -c 0 "$py" -B "$P/audit.py" | diff "$P/audit.txt" -
```

## Did shifting pressure toward the heel help?

Reject the [pressure change](pressure.py) on the short mechanical test.
At 2 ms the original controller's combined center of pressure was 52.6 to 53.3 mm ahead of the rear loaded edge in the four backward cases.
The toes still carried about 167 N in total, with another 11.5 to 11.9 Nm available before the correction reached its lower limit.
The corresponding margins were 83 to 84 mm in lateral controls and 90 mm at rest.
Those distances describe the contact geometry, not the pressure shift that a motor can deliver.

The candidate uses current rearward center-of-mass speed beyond 0.02 m/s and the previous solve's toe loads.
The step must be active and each sole must have carried at least 20 N.
At the first tick the preceding loads are from quiet stance.
Both ankles receive the same adjustment, limited by toe load, the original balance correction range and the motor caps.
The candidate receives no push direction, timing or force.

The [paired results](pressure.txt) cover the same 8 ms after impact for all four backward cases.
The pressure change shifted the force-weighted center rearward by 17 to 18 mm.
Mean loaded slip decreased from 0.405 to 0.307 mm and RMS motor torque increased from 26.71 to 26.96 Nm.
Mean initial double support increased from 8.5 to at least 10.5 ms, with observation ending at 12 ms.
Quiet and lateral controls were unchanged at the recorded precision during these windows.

| Mean ground reaction pitch impulse over 8 ms, N m s | Original | Pressure change |
| --- | ---: | ---: |
| Normal | +0.265 | +0.407 |
| Tangential | -0.717 | -0.881 |
| Total | -0.452 | -0.475 |

The normal force helped oppose the rotation, but the tangential force added even more backward rotation in three of the four cases.
Only D25 improved at every resolution.
The decision rule required the same three or more backward cases to show both a rearward shift and improved net pitch impulse at all three resolutions, with favorable means at each.
The result stopped the study before any new five-second or fresh-onset tests.
The untested full runner in pressure.py is outside this result.
There are no rescue, loss or fall counts for this pressure change.
This rejects one way of moving pressure and leaves other control strategies open.

The first group in each numbered row gives the case ID from measurements.txt, original 2 ms pressure x and rear edge in mm, left then right heel and toe loads in N, and remaining correction in Nm.
The following groups show original and candidate mean pressure x, normal and tangential pitch impulse, initial double support, loaded slip and motor RMS.
The delta rows give candidate minus baseline pressure x, normal impulse and tangential impulse in groups of three at 2, 0.5 and 0.125 ms.
The finer steps replay the recorded commands.
They check the direction of the mechanical effect without changing the production solver.

```bash
nice -n 15 taskset -c 0 "$py" -B "$P/pressure.py" | diff "$P/pressure.txt" -
```
