# Why the transverse ball should keep moving

Use SI units throughout.
The model in [strike.ts]($EXPERIMENT_CHECKOUT/src/physics/strike.ts) specifies a translating effective boot of mass M = 2.5 kg and a thin shell of mass m = 0.43 kg, radius r = 0.11 m and inertia I = 2 m r^2 / 3.
At a contact with inward unit normal n, the ball surface arm is a = -r n.
Let J be the impulse on the ball.
The boot receives -J, so its impact velocity is f' = f - J / M.
The surface velocity relative to that boot is v + w cross a - f.
For the rigid frame, the support has zero velocity and accepts the reaction.
Count its momentum and torque reaction, and assign zero kinetic work to the stationary face.

## Analytic example

Start the ball at v = (0,10,0) with no spin, the left foot at (+10,0,0) and the right foot at (-10,0,0).
The contacts are diametrically opposite with normals (+1,0,0) and (-1,0,0).
For equal coefficients the normal impulses cancel in translation and the equal tangential impulses cancel in torque.
A gripped impact equalizes all three y velocities.
Transverse momentum therefore gives

    (m + 2 M) u = m V
    u = +0.791896869245 m/s
    J_y = -M u = -1.979742173112 N s per contact on the ball
    p_y of the ball after impact = m u = +0.340515653775 N s
    p_y of the two feet after impact = 2 M u = +3.959484346225 N s

The two sum to the initial +4.3 N s.
The x impulses on the ball are +N from the left boot and -N from the right, where N = M (1 + e) 10.
The feet reverse in x at -10 e and +10 e respectively, retaining +u in y.
Each receives +1.979742173112 N s in y.
This is a finite-mass limit.
Setting u to zero would overlook the recoil of each boot.

| Pair | N per side in N s | Maximum grip per side in N s | Base y in m/s | Trial y in m/s | Base joint delta K in J | Trial joint delta K in J |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Passive | 32.75 | 2.62 | -2.062615 | +0.791897 | -243.869892 | -245.772422 |
| Powered | 41.25 | 18.5625 | -5.193370 | +0.791897 | -155.808016 | -164.172422 |
| Mixed under the trial's common e | 37.00 | 2.96 on the low-grip side | -2.062615 | +0.791897 | -243.869892 | -212.197422 |

In the two equal-material cases, the available grip exceeds the impulse required to stick.
The original compression calculation already arrested slip.
Scaling its tangent by 1 + e then produces y = V - (1+e) 2 M V / (m+2 M).
For the passive case the feet finish at +1.037385 m/s in y while the ball finishes at -2.062615 m/s.
The relative slip has reversed to -3.1 m/s and the original friction impulse points with that final slip.
The powered example leaves -6.5 m/s of relative slip.
Both are net dissipative impacts.
The defect is the direction and magnitude of the grip impulse.
For equal materials the general one-axis limit is J_y = -sign(V) min(M m abs(V)/(m+2M), mu N).
At +80 m/s passive the cap gives +67.813953 m/s.
At +12 m/s passive, the compression-only grip cap is 2.0 N s and the final 2.62 N s budget suffices for sticking at +0.950276 m/s.
Freezing the first-stage tangent would miss this transition.

## A genuinely unloaded neighbour

A powered boot approaching a resting ball at 3 m/s gives J = (1+.65) 3 m M/(m+M) = +1.816126279863 N s and v_x = +4.223549488055 m/s.
The effective boot retains +2.273549488055 m/s, giving a separating relative speed of 1.95 m/s.
A tangent passive contact or an opposed neighbour receding at +6 m/s takes no impulse.
The old material choice used the mere presence of a passive candidate and gave +3.353242317 m/s at either unchanged support.
The two-stage solver agrees with the single launch within 2e-12 m/s in these two direct step examples.
Both sides have identical committed float velocities.

A neighbour at +3.8 m/s recedes during compression and catches the rebound.
Its required opposing impulse is -m M (4.223549488055 - 3.8)/(m+M) = -0.155397849713 N s.
The striker delivers +1.816126279863 N s.
The ball and the second boot then travel together at +3.862159139887 m/s.
A still opposed passive boot is loaded during compression.
The compression solution is U = 3 M/(m+2 M), with left load L = M (3-U) and right load R = M U.
The experimental common return coefficient is (.65 L + .31 R)/(L+R).
The resulting impulses are +6.043984 and -5.156983 N s and the ball leaves at +2.062793 m/s.
A loaded immovable face instead carries the opposing 7.5 N s that pins the ball against a passive 3 m/s boot.

## What changed and what was reused

The reviewed solver uses simultaneous updates from the other contacts' previous impulse estimates.
It sums the axis extremes in pairs for deterministic reordering.
Keep this structure and the existing single-impact friction disk, torque and mass calculation.
Compute compression with zero restitution.
If a rigid face is carrying compression, retain the existing compressed response.
Otherwise find the common e from the sum of the requested normal returns divided by the total compressive normal impulse.
The calculation can use closing speeds because all effective boot masses are equal.
The use of one load-weighted coefficient for unlike boots is a modeling choice.
The constants and this mixing convention have no fitted football data.
A zero-load neighbour has no weight and a vanishing load has vanishing influence.

In a second pass apply a floor of (1+e) times each compressive normal load.
It is expressed as an equivalent speed along the normal only.
The existing impact function recalculates the total tangential impulse subject to the final normal load.
A contact that requires more normal impulse to avoid closing can still load.
The second pass recomputes total impulses against the incident state.
It does not add an extra hit, another kick or a second independent friction impulse.
One finite mass is shared consistently by every boot.
The wall rule and the single-contact function were unchanged.

Early alternatives are preserved in [feedback.json](feedback.json).
The independent Newton velocity target gained 8.699931 J with a ball moving between two still powered constraints.
A binary material switch failed rotated tangent and tiny-load tests.
Increasing the internal fixed-face iteration allowance resolved 41 of 100 wall cases that reached the earlier iteration cap.
The ordinary iteration limit was retained for boot-only groups.
Two artificial many-contact cases reached that limit and moved by at most 5.71e-12 m/s under a threefold diagnostic allowance.
These bounded numerical iterations occur inside a single group.
The separate 24-event limit on successive impacts in stepBall is untouched.

## Independent work checks

For each contact reconstruct the actuator's or boot's effective recoil from the reported momentum share.
Check m delta v = sum J and I delta w = sum(a cross J).
Check net angular momentum by adding the opposite orbital impulse at each contact arm.
Verify J_n >= 0, length(J_t) <= mu J_n, and post-impact separation.
For a sliding contact, J_t minimizes its dot product with final tangential slip over that disk.
For sticking, slip is zero and unused grip is allowed.
The independent Python check computes J_t dot slip + mu J_n length(slip).
The JavaScript stress check projects a trial friction impulse onto the allowed disk and compares the result.
The two tests use different algebra.
An initially separating foot is allowed to react when another contact drives the ball against it.

The signed impulse work is the dot product of each J with the average of the pre- and post-impact relative surface velocities.
Resolve this into normal and tangent work.
Its sum must equal the change in translational and rotational kinetic energy of the ball plus the change in the finite boots.
This is an identity of the impact, independent of subsequent ankle constraints, gravity, turf, motor commands and referee intervention.
Positive ball energy is possible when a moving foot loses more energy.
The 900 frozen cases contain 291 such ball increases, up to 122.067559 J, and zero joint energy excess.
They include 61 cases with a positive aggregate endpoint tangent term.
Other contacts can redirect the slip during loading.
Endpoint work decomposition does not establish the time history of sliding.
This trial constrains total load, final slip, separation and aggregate energy.

For a fixed set of arms, let C be the stack of compression impulses and H map impulses to changes in the contact-relative velocities.
H is positive semidefinite because its quadratic form is the mass-weighted squared change of the ball, spin and boot velocities.
At a converged compression, active normals have zero relative speed and the tangent law gives C dot u(C) <= 0.
For k = 1 + e between 1 and 2, the comparison state Q = k C satisfies

    K(Q) - K(0) = k C dot u(C) + (k^2/2 - k) C dot H C <= 0.

Q supplies admissible friction impulses at the prescribed normal floors.
It can still leave another contact closing.
For the converged total impulse P,

    K(P) - K(Q) = (P-Q) dot u(P) - (P-Q) dot H (P-Q) / 2.

The normal part of the first dot product vanishes at the floor or at zero final normal speed.
The final tangent minimizes its dot product with final slip on a disk large enough to include the comparison tangent.
Hence that contribution is nonpositive.
This argument assumes the fixed contact map, exact convergence and a common coefficient.
A supported rigid face retains C and any unloaded face is free to catch a return.
Tiny nonzero loads near numerical tolerances remain a numerical issue.
The frozen explicit kinetic comparison exceeded the ideal inequality by at most 3.02e-11 J, within the predeclared tolerance.

The Python receipt [independent.json](independent.json) uses rational formulas for the limiting examples and separate vector arithmetic on all 21 fixed observations.
The stress receipt [frozen-stress.json](frozen-stress.json) records maximum momentum, angular and work discrepancies of 1.43e-14 N s, 1.20e-15 kg m^2/s and 1.28e-13 J.
The largest residual normal closing speed was 1.45e-10 m/s.
All 900 reorders and 900 physical reflections agreed exactly, including the axial transformation of spin and the individual boot shares.
The [rotated support controls](frozen-angles.json) passed 600 of 600 with maximum error below 1.04e-11 m/s.
The rigid-frame audit recovers one reaction by momentum balance.
It does not independently identify several simultaneous rigid reactions.
No multi-face uniqueness or arbitrary cluster convergence claim follows.

## Open references and scope

[Making a meaningful impact, equation 2.4](https://pmc.ncbi.nlm.nih.gov/articles/PMC4984984/) relates expansion to normal compression impulse.
That motivated comparing a normal load floor with the failed independent velocity targets.
The paper does not supply the choice of mixed coefficient here.

[Erin Catto's Solver2D](https://box2d.org/posts/2024/02/solver2d/) discusses constraining accumulated impulses.
That suggested limiting the total contact tangent, letting later iterations correct the existing estimate.
This experiment kept the project's simultaneous updates and added no solver dependency.

[Reflections on Simultaneous Impact](https://www.cs.columbia.edu/cg/rosi/rosi.pdf) distinguishes symmetry, momentum, energy and one-sided behavior.
That motivated separate directional, mirror, recoil and energy checks.

[Box2D simulation documentation](https://box2d.org/documentation/md_simulation.html) describes low-speed restitution suppression for jitter.
It does not justify an arbitrary cutoff in this model.
The repeated-impact blocker was preserved, without changing restitution, contact filtering, the 2 mm ankle convention or the event limit.

The [independent collinear pressure analysis](../receipts/pinch-plan.md) compares a separate 110-digit event model against the preserved trajectory.
Its ideal model omits drag, rotation and motor updates.
It provides a mechanism for the shortening return times and a useful follow-up test.
It does not establish how often such cases occur in matches.
