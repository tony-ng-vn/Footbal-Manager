# When a driven foot reaches the end of its travel

## What is being modelled

All lengths are metres, times seconds and impulses N s unless marked otherwise.
This is the existing horizontal one-boot-per-runner model, with the same height gate, shared 2.5 kg effective foot mass M, ball mass m = 0.43 kg, radius 0.11 and thin-shell inertia I = 2 m r^2 / 3.
The prescribed boot path is the motor carrier.
The 0.29 m travel radius and the existing longer range of an already folded ankle come from the reviewed model.
This is an externally driven system.
It does not recover an equal change in a dynamically simulated whole body or establish whether a runner could supply that force.

[MuJoCo's section on constraints](https://mujoco.readthedocs.io/en/2.3.0/computation.html) motivates treating the limit as a unilateral constraint.
[Stewart and Trinkle on simultaneous impulsive contact](https://www.cse.lehigh.edu/~trink/Papers/STicra00.pdf) motivates checking the motion each impulse actually produces.
The existing game law owns effective mass, tangential grip and spin.
The model here keeps the real crossing clock.
No external engine, calibrated actuator stiffness or new collision count was introduced.

## Impulse and work

Let n point from the foot to the ball.
Let a be the radial unit vector from the carrier to its travel limit, u the carrier velocity, f the foot velocity and q = (f-u) dot a.
Use the active row only on the mechanical limit.
J is the impulse on the ball from the foot and R is the impulse on the foot from the carrier.
A positive q is outward.

    f' = f + (R - J)/M
    R  = a min(0, J dot a - M q)
    (f' - u) dot a <= 0
    R dot a <= 0
    (R dot a) ((f' - u) dot a) = 0

This is the radial projection of the trial recoil.
A reaction that would pull vanishes, so the boot can unload inward.
At a freely sliding circular guide the carrier-frame speed stays fixed during the turn.
The guide can redirect momentum without doing relative work.
The laboratory work of a reaction is R dot u.
An outward collision with the stop dissipates energy in the carrier frame.
Internal stop work must be included even when the ball is clear.
At a free opening no ball impulse is transmitted.
The sign of motor work can be negative.

For a single frictionless normal with zero initial radial speed, incident closing c and d = min(0,n dot a), the independent compression result is

    Jn = c / (1/m + (1 - d^2)/M).

When a is opposite n the motor blocks normal recoil.
When the impulse would unload the stop the usual two finite masses apply.
The experimental solver evaluates the projection with total slip impulse inside the existing simultaneous solve.
It removes the compression-stage driver contribution from the return target and recomputes R on release.
Otherwise a friction change during release can be mistaken for restitution.
This distinction was measurable in four early oblique controls.
The code stores change and driver as J/m and R/m.
The separated patch exports this capability to callers that supply an active radial constraint.
It includes no automatic travel or foot-state detection in gameplay.

Angular momentum on the ball uses (-r n) cross J.
When analysing a 3D tangential kick at a horizontal boot, the instantaneous balance includes the effective vertical recoil channel in the impact law.
The actual private boot sweep carries only the horizontal components.
The quarter-path observer separately checks delivered horizontal velocity.
Stationary posts can absorb momentum and do no work.
An opening support can legitimately take an impulse at the instant another boot or a wall drives the ball into it.
An isolated opening foot cannot initiate a new collision.

## Finite time and support

The original [collinear reference](../../receipts/pinch-ideal.json) supplies the ideal collapse and finite comparisons.
Retain the parent [compression history law](../PHYSICS.md), its provisional 9 ms half-cycle, the free restitution coefficients, the full event guard and the original horizontal shape.
The code does not classify a path as an infinite series.
A real return during compression can release less energy, then normal pressure can persist.
This is a constitutive approximation.
A comparison with the finite reference is essential before drawing conclusions about a reduced count.

The caller finds the earliest outward travel root in the motor frame.
On a straight free segment solve the quadratic in the offset.
For an existing pressure packet evaluate the same predicted recoil displacement, including its first moment, and bracket the travel root.
On a guide use the sine and cosine trajectory of the free tangent in the translating frame.
A subsequent impulse changes the tangent at its own time.
Two exactly simultaneous mechanical stops share one projection.
The moving limit alone never appears as a hit.
A head-on pair of non-yielding drives demanding contradictory normal speeds, or a drive into a truly rigid opposing face, is reported as incompatible.
A failed numerical solve or an unsupported radial path is reported separately.
These checks are necessary and are not a general proof of geometric feasibility.

A new impact must reach actual geometry and pass the existing closing speed law.
A positive sub-threshold approach still has a physical entry time.
The code advances on its actual trajectory to the measured root and evaluates normal support there.
There is no speculative support distance, post hoc deletion, cooldown, solver-iteration touch or artificial progress interval.
The recoil anchor stores a measured relative vector and transports the relative displacement from it.
One-sided single-precision rounding of a shared solution can generate a false relative speed.
The candidate keeps that simultaneous solution at working precision.
Isolated release uses the stock rounding.
The measured opening and the independently reconstructed world gap are both retained.
They can differ by a few representable units.

The integrated external reaction projects both velocity and displacement.
On sliding turf a loaded midpoint re-evaluates the single free increment to include the correct drag.
A descending ball at zero height can transfer the existing landing impulse through a real closed contact immediately.
The candidate accepts that projection only if it loads a boot.
An unopposed landing keeps the original integration.
The first moment of the applied reaction locates its displacement contribution.
A trigger, an induced participant in an impact, a carried reaction, a free limit impulse and a frame contact remain distinct in the evidence.
Splitting the validation horizon keeps one motor clock, the same spent swing set, prior loads and one 24-group counter.

## Independent balances

On dry turf at 1 m/s with zero initial spin the slip stays positive throughout 1/120 s.
Let Ft = 0.55 m g and Fd = 0.5 rho pi r^2 Cd U^2 with the reviewed air constants.
A locked normal support supplies (Ft + Fd) h and the work is U times that impulse.
At U = 1 this gives 0.0193804412571 N s, 0.0193804412571 J and 0.613125 rad/s final spin.
The turf accounts for 0.0186819004840 J, drag for 0.0000465662571 J and spin for 0.0006519745160 J.
The free-recoil solution instead shares the speed loss and cannot be clipped afterward without changing delivered motion.
A pure landing with side speed 2 m/s is a stronger release test.
The landing immediately removes 0.55 times the downward speed along the slip direction, the locked contact restores only x, and the large sideways speed then opens contact.
The test advances the analytic post-landing state freely and compares x, speed, spin and the empty touch list.

For a stopped 0.2 m/s drive A and initially stationary ball and B, the common outgoing speed is 1.31 times 0.2 = 0.262 m/s.
B receives 0.655 N s.
A supplies 0.76766 N s and its carrier supplies the same momentum and 0.153532 J.
The kinetic increase is 0.10056346 J, leaving 0.05296854 J dissipated.
With remaining travel the unrestricted first hit instead gives 0.120626151 m/s common to the ball and B.
The stop time is travel divided by 0.141373849 m/s relative recoil.
A reaches its stop with no subsequent return for reserves between about 0.661449 and 1.178115 mm.
Below the first threshold there is a later true catch in the dry reference.
Above the second there is no stop this step.
A positive gap at the return to A can require a separate later contact with B when air drag is restored.
The exact independent schedules are in [stop.json](stop.json).
The sums in [axial.json](axial.json) include internal reactions as well as contact and pressure impulses.
The shorter per-trial fields in the raw probe split those terms apart.
