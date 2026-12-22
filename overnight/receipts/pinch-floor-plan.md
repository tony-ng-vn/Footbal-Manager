# Is the ball already running into the shoe again after the floor responds?

In an exploratory inspection the first rearward near-control ball came out of the foot impulse with vertical velocity -6.34 m/s and ended the interval at +3.73 m/s.
The foot was descending.
The other known failure, 9867857, leaves the first downward impulse at -2.86 m/s.
These selected trajectories have been inspected and are development cases.
No rate in the general population follows from them.

## Test before changing anything

1. Independently compute the immediate ground response at the original contact time.
Use the recorded first impulse in all 42 examples, the bottom convention and the dry, slick or slow parameters from the reviewed source.
Do not treat a later landing as simultaneous.
Check the normal speeds before the shoe, after the shoe, after the floor, and after allowing the 2.5 kg effective mass the inferred recoil.
Compare to a measured advance of 1e-9 s and the full unused interval of the identical substep, including the 3D distance from the moving marker.
2. Vary the floor response analytically, retaining the incident ball and boot unchanged.
Test an upward versus downward exit, no floor grip, no floor restitution, both removed, and alternate turf settings.
These counterfactuals isolate causes, not recommended game settings.
3. Keep the recorded path of the shoe and check the first 1, 0.5, 0.25, 0.125, and 0.0625 of the remaining time, the limiting derivative, and changes of sign after the positive floor reaction.
Compare a freely recoiling foot and a shoe forced back onto the kinematic track.
Measure earlier reentry for the same shoe versus a new later crossing.
4. Solve a frictionless reference case with both contacts active from rest on the surface, when the boot would compress the ball into the turf.
Require normal complementarity to 1e-9 m/s and finite-mass work accounting to 1e-8 J.
Test open, level, downward and nearly vertical contacts, alternate mass and restitution, mirror, horizontal rotation and change of units.
Check for contradictory controls by cross-validating the reduced result against direct momentum equations or a numerical solver.

This identifies a necessary condition for a well-defined simultaneous response.
It cannot validate shoe shape, the original contact-point accuracy, frictional multi-impact uniqueness, real shoe compliance or human load-bearing.
Do not tune any trajectory, export a new game rule, or modify the source recordings.

## What the recordings show

All 34 recorded first impulses immediately separated the ball from the moving shoe when viewed alone.
Twelve of those directed a grounded ball down into the pitch.
In four, the floor response at that same instant put the ball back into the shoe.
Those were precisely the four recorded trials in which the same marker struck again.
The other repeat pair, 9867859, first hit one toe, cleared it, and hit the other toe about 29 ms later.
The 42 recordings include deliberately selected failures and 8 misses.
Mirrored trials share starts.

| First impulse, left version | Relative speed after shoe | After simultaneous floor bounce and grip | With inferred shoe recoil | Overlap by next sample |
| --- | ---: | ---: | ---: | ---: |
| Near fixed | +4.256 m/s | -4.767 m/s | -2.240 m/s | 26.662 mm |
| 9867857 chosen | +2.263 m/s | -1.768 m/s | -0.424 m/s | 1.655 mm |
| 9867859 other shoe | +0.638 m/s | +0.638 m/s | +1.017 m/s | None |

Positive is opening.
The left near case still closes at 1.280 m/s without turf grip and 2.126 m/s without bounce.
Both removed yield a positive gap derivative, which describes a diagnostic and would change real floor behaviour.
All three existing surfaces still led to closing in the four examples.
The first sixteenth of the remaining interval already added 1.94 mm to the near overlap.
The full-step remainder reproduced the exact stored next ball in every case.
One-sided 1 ns measurements agreed with the independently reconstructed rates within 0.00000033 m/s.
The first version of this test assumed the collision normal was exact.
That assertion failed.
The linear relative chord supplied a slightly different normal from the integrated sphere location, with a maximum norm difference of 0.00004165 at a first impulse.
Recomputing with either normal changed none of the signs.

The separate frictionless calculation constrained ball, moving finite-mass shoe and pitch simultaneously, using the incoming normal speed and a pitch at rest.
The two-body impulse and direct velocity system agreed within 2.85e-14 over 1,344 comparisons including mirrors and unit transforms.
The greatest work residual was 1.14e-13 J.
There were 448 examples where restoring the prescribed shoe velocity afterward would violate the solved separation inequality.
These factorial controls are not independent observations.
A shoe pinned to a penetrating motion cannot be made physical simply by applying more pulses.
This does not validate a unique simultaneous response for a deformable boot, a spinning ball and a frictional pitch.

The first invalid case can occur at zero elapsed time.
A finer time step alone leaves that instantaneous inward velocity intact.
Resolving another contact within a step will still be needed for true later crossings.
Separate those requirements in the next test.
Do not filter all rapid contacts out after the fact.

The archived data, scripts and exact conditions are beside this note.
Run node floor-probe.mjs from the reviewed checkout with the absolute path to the script, then run floor-check.py and floor-reference.py using the existing research environment.
Each writer protects its evidence with exclusive creation.
Reproduce in a separate copy with an empty receipts output set.
