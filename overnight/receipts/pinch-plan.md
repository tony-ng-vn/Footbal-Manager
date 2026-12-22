# Why two closing boots can exhaust a 24-impact step

I first knew one of the failing cases and the count of 17 failures in 60 two-boot trials.
Its dry incident ball has forward speed -6 m/s, opposing boot velocities +4 and -4 m/s, left contact at the start and 30 mm clearance at the right.
I inspected the development reproducer.
Any comparison with those 60 trials is explanatory.
It is not a new validation sample.

Hypothesis: an idealized ball obeying the specified mass and restitution can undergo an infinite sequence of pairwise inelastic collisions in finite time.
That would make a larger event guard or smaller integration step an incomplete solution.
[Zhou and Kadanoff](https://arxiv.org/abs/mtrl-th/9604003) analyze three-particle collapse.
The unequal masses and numerical estimates here are a separate derivation.
[Luding and McNamara](https://arxiv.org/abs/cond-mat/9810009) explain why instantaneous contacts cause trouble and discuss finite contact duration.
Their treatment is a reference for a test, not a calibration for football.

Check a collinear idealization with no drag, turf, spin or motor reset.
The boot mass in strike.ts and ankle.ts is M = 2.5 kg and the ball mass m = 0.43 kg.
Start with the passive restitution e = 0.31 from the match.
Let c0 be the first closing speed and c1 the closing speed at the next boot after impact.
Set q = (1 + e) / (1 + m/M).
An impact changes the ball's velocity by q times the closing speed.
The preceding foot is still separating at e times its preceding closing speed.
Consequently c[n+1] = q c[n] - e c[n-1] as long as there is another closing impact.
The gap that opens during flight n is e c[n-1] dt[n].
Dividing by c[n+1] gives the next flight time.
If a closing speed vanishes or turns negative, terminate the sequence.

1. Derive the positive-root condition and compare the actual 24th event to the ideal timing.
2. Check the recurrence against a separate high-precision event-driven simulation using positions, velocities, impulses and momentum, including mirrored travel.
3. Test equal-mass, elastic, just-above-critical and unequal-speed controls, changes of scale and the original 60 trials.
4. Compare the exact ordered times on the exemplar, explain the numerical assumptions, and identify where the approximation ceases to predict the game.
Do not install any library, write to a gameplay module or tune a guard.
Require agreement to 1e-24 s across the first 32 ideal events if they exist.
Keep the actual residuals for the game without treating a heuristic cutoff as physics.

## Result

The idealization has characteristic equation x^2 - q x + e = 0.
The smaller root is s.
If the roots are positive and distinct and c1 > s c0, the speeds stay positive.
The limit for the sum of all the flight times is the initial right gap divided by (c1 - s c0).
One way to check is to express each interval as a constant times the difference between consecutive terms of s^n / c[n].
Multiplying the previous interval by e c[n-1] / c[n+1] verifies this construction.
The root condition changes at e = ((1 + m/M) - sqrt((1 + m/M)^2 - 1))^2, here about 0.31448.

With the model's passive restitution of 0.31, the exact one-dimensional limit for the selected closing trial is 7.36656 ms inside one 8.33333 ms step.
The common velocity in that limit is -0.475138 m/s by momentum conservation.
An independent 110-digit event simulation checked the first 48 idealized impacts, including the mirror.
Impact 24 was predicted at 7.33377 ms.
In the actual experimental engine it came at 7.33008 ms.
Every one of the first 24 event times was within 3.69 microseconds of its ideal counterpart.
That is strong evidence for a physical-model problem with repeated pairwise collision handling.
It does not mean floating point code actually generates infinitely many events.

Across the 60 two-boot probes, all 17 engine guard failures were among the 30 idealized cases with a 25th hit inside the step.
The other 13 predicted cases completed with exactly 24 groups, so an idealized prediction alone cannot decide whether the real code throws.
The original solver allows the 2 mm support band to transmit load before contact.
The rejected caller change removes this shortcut and exposes repeated impacts.
The solver has drag, rounding, a finite geometric tolerance, a stopping condition and 3D effects that this calculation omits.
The 60 probes were designed stress tests, not a match frequency estimate.

Equalizing the three masses reduces the test to two collisions.
Doubling the gap shifts the predicted limit into the following interval.
Changing restitution from 0.31 to 0.315 removes collapse in the idealization but leaves 56 events inside one step.
Tuning that constant or increasing the event guard would therefore be a poor resolution.
A prospective test should preserve truly separated hits, passive misses and finite impulse limits, and handle compressed support collectively after contact.
It should verify nonpenetration, balance of momentum, energy, event ordering and match outcomes without admitting a boot across a positive gap.
Use python3 -B pinch-ideal.py for a read-only repeat.
The pressure data and the scenario geometry are in ../compression/caller/.
The full table, controls and time comparisons are in pinch-ideal.json.
