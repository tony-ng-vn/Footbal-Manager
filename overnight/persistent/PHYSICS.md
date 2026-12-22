# Contact mechanics and their limits

## The singularity is real in the reference problem

Start with a 0.43 kg ball moving at -6 m/s, touching the left 2.5 kg boot moving at +4 m/s.
The right boot moves at -4 m/s and starts 30 mm clear.
Only this reference removes drag, grounding, spin, lateral motion and motor resets.
For a positive approach speed c and passive restitution e, the ball gains q c along the contact normal, where q = (1 + e)/(1 + m/M).
The next closing speed loses the preceding separation speed.
With c0 = 10, c1 = q c0 - 2 and first interval 0.03/c1,

    c[n+1] = q c[n] - e c[n-1]
    dt[n+1] = e c[n-1] dt[n] / c[n+1]

Stop when the next approach is nonpositive.
For distinct positive roots of x^2 - q x + e = 0 and c1 > s c0, where s is the smaller root, the geometric differences in s^n/c[n] telescope to T = 0.03/(c1 - s c0).
The discriminant vanishes at e = 0.314479610913 for these masses.
At e = 0.31 the sequence genuinely accumulates at 7.366562786465 ms.
The total momentum is -2.58 kg m/s, giving all three bodies -0.475138121547 m/s at the limit.
The prior [derivation]($PHASE1/receipts/pinch-plan.md) and [110-digit position check]($PHASE1/receipts/pinch-ideal.py) supplied independent controls.
The previous 24 measured hit times are in [the input receipt]($PHASE1/receipts/pinch-ideal.json).
[Zhou and Kadanoff](https://arxiv.org/abs/mtrl-th/9604003) motivated checking a true accumulation before making a stabilization change.

At e = 0.315 the same setup has 106 finite encounters, 56 within 1/120 s and the last ever at 35.62909 ms.
A very small tail speed and exhaustion of 24 groups do not identify collapse.
The 24-group limit remains essential for an unhandled return or incompatible constraints.

## The tested approximation

[Box2D](https://box2d.org/documentation/md_simulation.html) motivated testing a weak rebound cutoff first.
That cut the guard failures immediately but also changed clean, isolated rebounds.
[Luding and McNamara](https://arxiv.org/abs/cond-mat/9810009) motivated investigating the difference between an instant hit and a contact under continuing compression.
[Drake's contact guide](https://drake.mit.edu/doxygen_cxx/group__compliant__contact.html) reinforced requiring actual surface contact for a load.
These sources do not supply a calibrated passive football law.

Use the achieved boot centres and the existing horizontal radius and 0.12 m height gate.
The unchanged post geometry, ground law and whole-ball rule share an integrated path clock with the boots.
A padded chord only finds candidates.
The sweep brackets an actual entry or a glancing closest approach, with an explicit search for release before same-surface reentry.
A support must be within 8 machine epsilons times max(1, abs(x), abs(y)) metres of the surface or already compressed.
The 2 mm yielding distance is never an admission radius for the impulse.
Neither a timer nor a count makes a separated surface eligible.

For a normal mode of reduced mass mu, stiffness mu w^2 and deflection x, the corresponding kinetic speed scale is w x.
[Shinkai et al.](https://pubmed.ncbi.nlm.nih.gov/19276844/) measured about 9 ms for maximal instep contact.
I used that as a provisional half-period with w = pi/0.009 per second and used the existing give of 0.002 m as a cap.
No passive squeezing measurement established either parameter.
For a subsequent hit at the same surface during this motor step, use

    r = max(0, dot(n_old,n)) min(w give, max(0,speed_old)) / (1 + w delta_t)
    e_eff = sqrt(max(0, e^2 - (r/c)^2))

The denominator is one implicit relaxation step since the last impact.
At a loaded boot the stored speed becomes max(c,r), so a weaker impact does not erase all residual compression.
If there was no previous load, r = 0.
This subtracts at most mu r^2/2 from the two-body recoverable normal energy mu (e c)^2/2.
Only the release weakens.
A new physical hit still transfers its compression impulse, even when release is zero.
This is a dissipative approximation, with no integrated elastic displacement or independently measured recovery curve.
The scalar belongs to a boot index or frame part within a single step.
It is not persistent across 120 Hz motor resets.
Part names can also alias different locations along a frame member.

The shared solver uses the existing strike effective mass and spin, the passive 0.31/0.08 and powered 0.65/0.45 rebound/friction pairs, and the prior compression and friction solve.
For simultaneous boot hits, the nominal or attenuated return is weighted by each compression load.
A loaded fixed face carries compression.
Grip is solved against total slip.
The scalar energy identity above is exact for an isolated hit.
It is a modeling choice for a coupled group, so total work, recoil, angular momentum and kinetic energy were checked separately.
The solver-only patch includes those stages with the stock caller, which does not maintain or request residual history.

## Continuing load and release

[Smith et al.](https://www.cs.columbia.edu/cg/rosi/) motivated testing breakaway in addition to conservation and order.
The [shoe and ground counterexample]($PHASE1/receipts/pinch-floor-plan.md) shows why a second constraint can undo apparent separation immediately.
Here the constraint remains horizontal.
There is no new shoe, floor, or rounded-collision model.

For a current contact within 1e-6 m/s normal speed, test the sign of free acceleration, including relative curvature, on a copy over cbrt(machine epsilon) times DT.
The unilateral normal solve can return zero force and release the surface.
The copy does not change physical time.
When the contact bears, project both the free endpoint velocity and the mean displacement velocity using the same masses.
The second projection estimates the first moment of force.
For a positive normal impulse J and displacement correction represented by Q over the interval, the effective application fraction is 1 - clamp(Q/J,0,1).
Iterate the changed normals up to six evaluations.
Use the same predicted recoil while searching for another arrival and commit only the accepted interval.
A continuing normal load is internal to the path and adds no touch.
No extra turf or tangential friction is charged there.
A touching boot may also catch a frame-led arrival in the same compression solve.

This projection is approximate when the contact normal or bearing set changes within an interval.
The coefficient clamp, endpoint correction at a resting frame, finite root brackets, per-step history reset, existing speed thresholds, and rounding on release remain limitations.
The solver does not furnish a convergence certificate on arbitrary clusters.
The weak case retains shared normal velocities at high precision because rounding the ball alone can recreate motion.
The full caller can still emit unjustified cut-point loads, as the [measurements]($PHASE1/persistent/RESULTS.md) show.

## Why the ankle changes the answer

The frozen solver predicts a free 2.5 kg recoil.
The unchanged ankle code clips the resulting endpoint displacement to its available range and interpolates that motion over the remaining time.
This can change the velocity used by the next sweep after the impulse has already been chosen.
A fully extended passive boot can therefore keep driving into the ball.
The independent axial checks below assume a prescribed translating carrier and a hard, perfectly plastic ankle stop.
Whether a real leg behaves like this prescribed actuator remains unverified.

Let A travel at U = 0.2 m/s toward a stationary ball already touching stationary B.
For an ankle at its rear stop, nonpenetration requires vB >= vBall >= U.
Even the minimum plastic response needs JA = (m+M) U = 0.586 N s and JB = M U = 0.500 N s.
The ball and B gain at least 0.0586 J.
The moving driver does 0.1172 J of work for that plastic solution.
With e = 0.31 on the first hit, a moving rigid support instead gives vBall = vB = 0.262 m/s, JA = 0.76766 and JB = 0.655 N s.
Work is 0.153532 J, the kinetic gain 0.10056346 J and dissipation 0.05296854 J.
A future design must account for that work or let the carrier itself give.

With positive reserve R the first hit sees a free A.
The ball and B leave together at V = (1+e) M U/(2M+m) = 0.120626151013 m/s.
A recoils relative to its carrier at W = (M+m) V/M = 0.141373848987 m/s.
The ball initially opens at e U = 0.062 m/s.
The stop is reached at R/W, while the ball is already clear.
An internal stop impulse then changes only A.
A can catch up at R/(U-V) if that time is inside the step.
The release rule under test gives zero rebound for this second closure throughout this one-step panel.
The moving stop receives a reaction only when loaded.

| Remaining travel | Stop time in ms | Second ball hit in ms | Peak opening in micrometres |
| --- | ---: | ---: | ---: |
| 0 mm | Already engaged | None | 516.667 |
| 0.100 mm | 0.707344 | 1.259861 | 43.855 |
| 0.600 mm | 4.244066 | 7.559165 | 263.132 |
| 0.660449 mm | 4.671647 | 8.320735 | 289.642 |
| 0.662449 mm | 4.685794 | Outside step | 290.519 |
| 1.000 mm | 7.073444 | Outside step | 438.554 |
| 2.000 mm | Outside step | Outside step | 516.667 |

A projected endpoint alone conflates two different thresholds, 0.661448742 mm for a second ball hit and 1.178115408 mm for reaching the stop.
At 0.1 mm reserve the dry candidate misses the return with one part and calls the next hit at 0.260417 ms with 32 parts, even before the stop engages.
With zero reserve dry candidate counts are 1/2/4/8/16/20.
Restoring the actual match integration gives 1/3/6/14/guard/guard.
This difference is why the guard failure must be reproduced on the real path.

[stop.mjs]($PHASE1/persistent/stop.mjs) checks work, energy, nonpenetration and momentum including the carrier at every analytic event.
[stop_check.py]($PHASE1/persistent/stop_check.py) independently integrates signed positions and velocities in 60-digit decimal arithmetic, racing the next stop, ball crossing and cut.
Across nine reserves, two signs and 1 through 128 binary subdivisions, 144 paths agree on 192 ball groups and 96 separate internal stop events.
Maximum timing error was 2.34e-18 s, impulse error 1.01e-16 N s and speed error 2.30e-16 m/s.
Nothing in this post-freeze check changes the candidate.
## Smaller continuous case with no incident impact

Remove the opposing boot and start the ball on dry turf at exactly the foot speed U.
The ankle is at the rear hard stop, the initial normal relative speed is zero and the ball has zero spin.
Use the experiment's normal-only continuing boot pressure and the reviewed thin-shell turf model.
The support acts through the centre, and the carrier continues at U.
With k = 2/3, I = k m R^2, mu = 0.55, R = 0.11 m and h = 1/120 s, define

    Ft = m mu g
    Fd = 0.5 rho pi R^2 Cd U^2
    Fboot = Ft + Fd
    omega(h) = Ft R h / I
    slip(h) = U - R omega(h)

For U = 1 m/s, rho = 1.225 and Cd = 0.24, final slip is still positive at 0.93255625 m/s.
The initial sliding mode therefore holds over the full interval.
The hard stop keeps the relative normal velocity at zero with a compressive force of 2.325652951 N.
No closing impact or release occurs.
The driver supplies 0.0193804413 N s of momentum and 0.0193804413 J of work.
Turf dissipation is Ft h (U + slip(h))/2 = 0.0186819005 J.
Aerodynamic loss is Fd U h = 0.0000465663 J.
The remaining 0.0006519745 J equals I omega(h)^2/2 and goes into spin.
This comparison is conditional on a prescribed carrier with normal-only boot support.
A compliant body that actually slows would also need a consistent force and work balance.

[The independent check]($PHASE1/persistent/bearing_bound.py) verifies the constants from the reviewed source and sums signed segments at 0.2, 1 and 4 m/s over 1 through 128 parts.
The frozen caller instead projects drag against a freely recoiling foot, assigns 0.0165344423 N s at 1 m/s and reports zero projected gap.
Clipping that recoil leaves the boot ahead by 27.5574 micrometres.
The actual ball is at 8.305776 mm and moving at 0.993386223 m/s.
The earlier private-depth estimate uses the free-recoil correction.
The new diagnostic explicitly reconstructs the clipped boot before comparing endpoints.
