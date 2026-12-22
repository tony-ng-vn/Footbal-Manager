# What the impulse calculation establishes

The question is whether the recorded moving surfaces can leave a spinning ball in a state that is still possible immediately after an impact.
The first failing state is a ball on an occupied pitch.
A later arriving boot is a second test of the same requirement to check all surfaces after every velocity change.
The model estimates impulses and their work.
Its compression variable is the loss of inward normal velocity and associated negative work.
It has no deformation length, stiffness, force curve or resolved contact duration.

## Existing options and why they matter

The archived strike already supplies a finite effective mass, tangential grip, ball spin and a reaction.
The archived motion code already supplies free flight, drag, gravity, rolling, sliding, settling and the first time of landing.
The encounter lab already measures two feet on real motion paths, a conservative body boundary and command, plant and transfer tests.
The missing pieces were the simultaneous state at an occupied pitch, the cost of reinstating the measured path and a search over the rest of the same motion interval.

- [Catto's solver comparison](https://box2d.org/posts/2024/02/solver2d/) motivated bounding the accumulated impulse and allowing an iteration to take some back.
  [Box2D's simulation notes](https://box2d.org/documentation/md_simulation.html) discuss low-speed restitution.
  The lab retains the existing pitch settling law and introduces no per-boot time rule.
- [Smith and colleagues on multiple impacts](https://www.cs.columbia.edu/cg/rosi/) motivated comparing joint and propagated loading, checking symmetry in reversed order, and demanding release evidence.
  Solving every initially touching normal as one simultaneous compression was a real alternative.
  It preserved the first four signs but lost eight archived transfer records.
  The alternative that switched to it on a failed response had a large velocity jump near the switching angle.
  The selected law distinguishes a closing surface from a resting neighbour by measured relative velocity.
- [The energetic restitution formulation](https://maeresearch.ucsd.edu/~vlubarda/research/pdfpapers/JAM-09.pdf#page=3) motivates limiting recovered work by the square of the restitution coefficient times the compression work magnitude.
  Friction and a new support projection do not replenish that budget.
  The work restriction does not identify a unique law for simultaneous frictional impacts.
- [Zhou and Kadanoff](https://arxiv.org/abs/mtrl-th/9604003) and [Luding and McNamara](https://arxiv.org/abs/cond-mat/9810009) motivate the one-dimensional controls and caution about treating a fast series of rigid collisions as independent physical strikes.
  [Drake's compliant contact guide](https://drake.mit.edu/doxygen_cxx/group__compliant__contact.html) motivates measuring deformation before selecting a compliant law.
  [Shinkai and colleagues](https://pubmed.ncbi.nlm.nih.gov/19276844/) measured 9.0 +/- 0.4 ms of contact in maximal instep kicks.
  That experiment does not calibrate a rolling toe graze, pressure from two boots or a release threshold for this rig.
  Its duration was never used to filter contacts.

The source list and original comparisons are in [the shared notes](../SOURCES.md), [the floor study](../receipts/pinch-floor-plan.md), [the strike audit](../receipts/strike-audit.md) and [the encounter fault report](../encounter/FAULTS.md).

## Geometry, gravity and time

World coordinates use metres and seconds with z up.
The recorded position is the ball bottom, so its centre is p + (0,0,R).
The ball mass m is 0.43 kg, R is 0.11 m and the thin shell inertia I is 2 m R^2 / 3.
Each measured toe and heel sphere has radius 0.055 m.
The inward normal points from its centre to the ball centre.
All four markers on each player have the same mass, restitution and grip law.
Each marker velocity q is the displacement between the achieved endpoints divided by 1/120 s.
It stays fixed across numerical subdivisions.
The private 20 Hz observation and command clock cannot see the fractional contact time in advance.

Flight advances with the original drag, spin, wind, lift and gravity until the first landing or earlier marker entry.
A rolling ball already supported by the pitch receives a normal support impulse m g dt for the elapsed grounded span, balanced by its weight.
Here g is 9.81 m/s^2, so uninterrupted two-second support is 8.4366 N s.
The existing grounded integration spends the sliding and rolling allowance for that elapsed time.
An impact at zero elapsed time has no finite impulse from gravity.
A downward impulse into an occupied plane can nevertheless require an immediate normal reaction, since downward speed is inadmissible at zero height.
A ball in flight cannot receive that reaction before landing.
The existing dry, slick and slow pairs of restitution and friction are (0.60, 0.55), (0.63, 0.32) and (0.49, 0.68).
A pitch compression whose restitution would return less than 0.45 m/s settles.
Each induced load uses its own approach speed.

The sweep queries the same integrated free piece at every trial time.
It bounds the deviation from the chord using the velocity derivative, rejects demonstrably open intervals and bisects the earliest inward crossing on a monotone bracket.
The chord minimum remains a diagnostic.
Every outgoing piece is swept again against every heel, toe and the next landing.
No shoe is placed at a preferred ball location.
No decision, foot identity, event category or seed changes the physical law.
A positive distance above 1e-11 m must be observed before rearming a previous shoe.
A missing proof of opening stops a new event.
A pose knot alone cannot create a new strike.

## Impulses and work at one timestamp

At a contact let n be its inward normal, r = -R n and q the current surface velocity.
With ball velocity v and spin w, the relative contact velocity is u = v + w cross r - q.
The signed normal rate s = u dot n is positive on separation.
The translational normal inverse mass is a = 1/m + 1/M for a freely translating shoe of M = 2.5 kg.
The pitch or an explicitly driven shoe uses 1/M = 0.
A ball impulse J changes v by J/m and w by (r cross J)/I.
A free shoe receives -J and changes velocity by -J/M.
The ground has an equal opposite reaction and zero surface velocity.

1. Compress the surfaces that approach.
   For a single passive normal the load is max(0,-s/a).
   For two normals the shared ball couples the rows by (n1 dot n2)/m.
   Eliminate a passive row where possible and iterate the bounded normal and shear impulses.
   A nonzero passive load ends at zero relative normal speed.
   If both contacts already approach, solve their compression together.
2. For a phase with impulse J the signed relative work is J dot (u_before + u_after)/2.
   Normal and tangential terms are recorded separately.
   An eligible release can return only E = e^2 max(0,-W_normal_compression).
   The nonnegative return load L solves L (s_before + s_without_L + a L) = 2 E with the other impulses held at their current values.
   The shoe uses e = 0.65 and friction 0.45.
   If the pitch was initially resting, it receives compression and a possible return only when the first response actually closes it.
   Time has not advanced between stages.
   Carry any remaining inward rates into a passive projection, with no additional kick.
3. Grip acts against the slip measured at the start of each stage.
   Its magnitude cannot exceed the current Coulomb bound, the impulse that would stop that slip in isolation, or the available normal load computed without shear times friction.
   When two rows return together the last bound uses each row's own return budget.
   This is a conservative shear approximation.
   It prevents grazing friction from creating the normal load used to justify still more friction.
   Verify nonpositive shear work and no reversal caused by an applied grip along that axis.
4. Call the sum of freely applied ball impulses from one shoe Jf.
   Its recoiled speed is q - Jf/M.
   Restoring the measured path needs an external +Jf on the shoe and signed work W_reset = q dot Jf - |Jf|^2/(2M).
   Check the opening rate again with the restored velocity.
   If it now closes, solve the driven bearing load, any newly induced support and a single recovery funded only by the bearing compression.
   Finish with a passive reaction if needed.
   These pressure impulses P act on the ball while the external drive supplies +P to the shoe against the contact reaction.
   They add sum(q dot P) of work and zero extra swing requests.
5. Check the full identity delta K_ball = W_reset + sum(q dot P) + sum(W_normal + W_shear) including ball spin.
   The field motorWork is the signed external work in this identity.
   The alternative boundaryWork at a prescribed velocity is q dot (Jf + sum(P)).
   It differs by the free recoil term |Jf|^2/(2M).
   Adding it to motorWork would double count the same actuation.
   The ledger checks normal return, friction passivity, linear and angular impulse and the final signs independently.

The lab screens max(0,W_reset) + sum(max(0,q dot P)) against M |q|^2/2 and sum(|P|) against M |q| per onset.
Negative work cannot buy a bigger push.
These conservative screens are choices for this experiment.
They do not measure available human work, continuous power or a support leg's ability to carry it.
Repeated same-boot loads in one interval were also summed after the run and checked against a single allowance.
That aggregate check is an audit of the observed cases and is not a general joint actuator model.

## The near right toe, fixed launch

At 0.6851021205 s in step 82, the toe velocity was (8.05092, 0.75000, -3.20400) m/s and n was (0.81331, 0.20196, -0.54565).
The centres were 165.000 mm apart.
Each row below occurs at that instant.
Small values are rounded to zero only in this table.

| Surface and phase | Initial rate m/s | Final rate m/s | Normal N s | Shear N s | Normal J | Shear J |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Free toe compression | -10.435 | 0 | 3.8285 | 0.9251 | -19.9748 | -2.6591 |
| Free toe release | 0 | 6.783 | 2.4885 | 0 | 8.4394 | 0 |
| Induced pitch compression | -6.3405 | 0 | 2.7264 | 1.4995 | -8.6434 | -9.0643 |
| Induced pitch release | 0 | 3.8043 | 1.6358 | 0.2899 | 3.1116 | -0.2444 |
| Free toe support | -2.2400 | 0 | 0.8218 | 0.3698 | -0.9204 | -4.1877 |
| Restored toe bearing | -2.8555 | 0 | 1.2279 | 0.5525 | -1.7531 | -4.6267 |
| Additional toe bearing | 0 | 0 | 0.4954 | 0.0893 | 0 | -0.6534 |
| Additional pitch bearing | -0.5942 | 0 | 0.6007 | 0.2001 | -0.1785 | -1.2089 |
| Driven toe recovery | 0 | 1.1294 | 1.3117 | 0.4286 | 0.7407 | -3.4205 |
| Pitch reaction during recovery | 0 | 0 | 1.0748 | 0.2858 | 0 | -1.9907 |

The first released ball still fell at 6.3405 m/s into the occupied pitch.
The pitch return left the freely recoiling toe closing at 2.2400 m/s.
The passive projection removed that rate.
Restoring the actual shoe motion closed the gap again at 2.8555 m/s.
The driver spent 51.2785 J to restore the shoe and 23.8606 J to support it.
The 75.1392 J cost was within 94.5569 J and the 3.2298 N s of pressure was within 21.7436 N s.
The ball gained 27.9049 J and contact lost 47.2343 J.
The alternative boundary work was 85.4031 J.
The opening derivative was +1.129403 m/s, confirmed by +1.129403 at 1 ns and +1.129466 at 1 microsecond.
The pitch settled and carried weight for the remaining ground span.
The corresponding [phase rows](results/phases.csv) and [complete shoe record](results/shoe.csv) retain unrounded numbers.

## Explicit boundaries

An occupied marker outside numerical tolerance, a below-ground state, non-finite input, an unresolved tangent, conflicting normals, coincident or occupied second markers, missing release, active grip, excess work, inward residual or unsafe body interval ends the supported path.
The sweep also has a finite budget of 128 uncertain subdivisions per query and 54 bisections per inward bracket.
A phase can take up to 256 iterations and one original motion interval can contain at most 24 events.
Exhaustion returns an explicit fault.
The only zeroing in the response is vertical roundoff below 1e-12 m/s after actual pitch loading.
The original value is retained as roundoff and work is rechecked.
The physical step returns no valid outgoing state for a rejected impulse.
The caller keeps the boundary, stops subsequent observation and denies transfer.
The full frozen foot trajectories are also run without body screening as a diagnostic, never to extend a credited run.
See [the evidence](EVIDENCE.md) for the failure counts and differing rigid limits.
