# What changed when the boot became finite

## Ground truth

All distances below are signed sphere clearance unless marked as the earlier horizontal projection.
A positive value means air, zero means touching, and a negative value means overlap.
For an ordinary passive impact, the relative motion must close along the outward surface normal.
A touching foot can also react to a second simultaneous load.
Proximity alone does not establish that reaction.

The existing game stores bottom clearance z and uses a ball radius of 0.11 m, an effective boot radius of 0.10 m and a top 0.12 m above turf.
For horizontal centre distance d, the free exterior gap in metres is

```
hypot(max(d - 0.10, 0), max(z + 0.11 - 0.12, 0)) - 0.11
```

This expression applies when the sphere centre is outside the solid.
The implementation uses the nearest exit feature if the centre starts embedded.
The vertical side gives the familiar 0.21 m horizontal reach when the ball centre is below the top.
The side joins the rim continuously as the centre rises past the top.
On the cap only the vertical component remains.
The normal on the rim points from its nearest point to the sphere centre.
A ball moving outward horizontally can still be closing because it is descending.

The effective cylinder is a model assumption.
It does not establish the dimensions or compliance of a real shoe.
See the [shared geometry plan]($PHASE1/receipts/geometry-plan.md) and its [original measurements]($PHASE1/receipts/geometry.json) for the sensitivity to the assumed top.
The [MuJoCo sphere-cylinder implementation](https://github.com/google-deepmind/mujoco/blob/3.3.7/src/engine/engine_collision_primitive.c#L288) informed the side, cap and rim distinction.
The offline [distance query](https://mujoco.readthedocs.io/en/3.3.7/APIreference/APIfunctions.html#mj-geomdistance) checked the shape in both argument orders.
No MuJoCo state or dependency participates in gameplay.

## Two original squeeze histories

The archive replay restores motor positions, ankle offsets, incident ball, private recoil trajectories and retained feet over 42 steps.
The earlier stock and support replays match their archived endpoints, impulse times and individual impulses.
The comparison follows each actual response path and a separate free path with the original prescribed boots.
The old horizontal claims retain their original meaning.

| Measured quantity | 9855801 | 9855803 |
| --- | ---: | ---: |
| Old horizontal projection inside at 75 ms, mm | 38.946971 | 25.054313 |
| Actual cylinder clearance at that same state, mm | +20.755527 | +28.781064 |
| Smallest gap anywhere on that old response path, mm | +0.607418 | +2.678939 |
| First unforced rim contact, ms | 25.174856 | 26.833712 |
| Contact-only change with old ankle, ms | 47.247 | 47.749 |
| Corrected joint hit, ms | 25.174856 | 26.833712 |
| Vertical component of unit normal | 0.73353 | 0.71159 |
| Inward speed before, m/s | 2.06640 | 1.95004 |
| Outward speed against commanded motion after, m/s | 0.24228 | 0.20712 |
| Ball vertical speed before and after, m/s | -1.44643 to +1.70081 | -1.46265 to +1.56835 |
| Motor work and ball kinetic change, J | 2.17408 and +0.16838 | 1.95182 and +0.06464 |
| Smallest retained clearance, mm | +0.361214 | +1.955373 |
| Corrected clearance at 75 ms, mm | +43.217592 | +33.192955 |

The first old responses came at 3.289 ms with over 43 mm of physical clearance.
All 28 old support loads and 44 stock loads in these two histories occurred at positive cylinder clearance.
Recomputing only the contact instant delayed both hits because the horizontally projected ankle had already retreated.
Once recovery, yielding and separation used the same volume, each trajectory had one simultaneous two-boot event and two real passive impulses.
The ball left the boots without a position correction.
The largest discrepancy between predicted and observed first times was below 0.5 picoseconds on these numerical paths.
This precision describes only the numerical comparison.
Physical calibration remains untested.
The minimum full sweep gap was above -1e-12 m.
The two horizontal boot momentum balances closed within 3.34e-15 N s.
The ball momentum residual after single-precision rounding was at most 5.27e-9 N s.

The [old paths]($PHASE1/ball/rounded/baseline-paths.json), [contact-only paths]($PHASE1/ball/rounded/shape-paths.json), [corrected paths and individual impulses]($PHASE1/ball/rounded/qualified-paths.json) and [recoil balance]($PHASE1/ball/rounded/recoil.json) keep these measurements separate.
The first 3,696 [baseline queries]($PHASE1/ball/rounded/baseline-oracle.json) and the 8,472 [comparison queries]($PHASE1/ball/rounded/qualified-oracle.json) agreed with the independent Cartesian closest-point calculation within 2.23e-16 m.
The extra 5,636 [queries on held outputs and open supports]($PHASE1/ball/rounded/held-oracle.json) agreed within 1.12e-16 m.
These queries verify signed geometry only.

## Six unchanged historical disagreements

The [original tests]($PHASE1/ball/rounded/inherited/checkout/boot-contact.test.ts) pass 10/10 on their original flat implementation.
The final cylinder passes 4/10 of the same file, including the original standing kick, support, diagonal drop, gravity release and departure assertions within those four tests.
The [unaltered failure log]($PHASE1/ball/rounded/check-unified-historical.txt) and [paired histories]($PHASE1/ball/rounded/qualified-legacy-diff.json) preserve all six disagreements.

| Old test | Independent observation |
| --- | --- |
| 1, descending pass | The minimum gap is 39.658 mm, with 42.795 mm of air at the old hit. |
| 2, just outside cap | At d = 101 mm a descending ball reaches the rim at fraction 0.471472 without spending the swing. |
| 7, second foot at a supported ball | The second boot stays at least 35.344 mm clear, with 45.564 mm of air at the previous lateral push. |
| 8, spinning near miss | The minimum true gap is 39.169 mm. |
| 9, lifted dip | The minimum true gap is 32.115 mm despite the dip below the old height. |
| 10, outward overhead pass | Descent produces 0.588 m/s inward along the rim normal at step 1 plus fraction 0.729042. |

In test 10 the advancing boot also touches at step 6 plus fraction 0.005483.
The tilted normal is outside the powered face cone.
The old later strike was credited 15.052 mm clear.

The new cap transfer check also exposed a mistake in the first connected-surface implementation.
A stationary ball fell up to 0.2064 mm through two tangent boots moving together.
Rechecking coverage at the exact departure instant fixed all 32 development handovers, while a 1 mm gap still gave a fall and a separate genuine arrival.
The [original failed transfers]($PHASE1/ball/rounded/dev-transfer.json) and [corrected transfers]($PHASE1/ball/rounded/qualify-transfer.json) include the two roster orders and both signs.

## One moving boot and a requested swing

The same real ball and achieved boot motion were restored twice for each anchor, once with every player and once with only the relevant player.
The hit, time, velocity and spin agree across roster sizes.

| Saved call | Player | Swing m/s | Actual closing m/s | Virtual closing m/s | First fraction |
| --- | --- | ---: | ---: | ---: | ---: |
| 83167 tick 221 substep 5 | away-8 | 0.2 | +0.555902 | -1.575643 | 0.826478733 |
| 2201 tick 213 substep 2 | home-10 | 0.5 | +0.285799 | -1.190073 | 0.499156926 |

Stock and the frozen flat implementation skip both.
The earlier [round-seven solver-only patch]($PHASE1/ball/round7.diff) restores both, but changes 48/48 valid incoming kicks and 36/48 stronger-swing controls to passive touches in the new panel.
Choosing the faster of two motions loses a legitimate kick whenever a slower powered stroke was already closing.
The new fallback checks whether the powered stroke can act first.
If it cannot, a physically reached boot translating toward the ball still produces a passive impact.
A restart continues to require a powered legal kick.

The [two-isolation receipt]($PHASE1/ball/rounded/qualified-anchors.json) shows both contacts at the predicted times with no swing spent.
The [same-state comparison]($PHASE1/ball/rounded/follow-history.json) confirms exact single-precision agreement with the ordinary passive impact on incident velocity and spin.
The combined version gives the same result with the swing disabled.
The standalone version preserves stock timing for the existing disabled-swing path, so that path remains 5.357 and 8.574 micrometres early.
On the next step in 83167 a real later touch is 0.924 microseconds early under the original chord, with 1.006 micrometres of open space.
The full timing version removes that residual.

On the unchanged stock tape, 2201 exposes the weak-swing miss at three consecutive input steps, 1280 through 1282.
When allowed to change the path at 1280, only the first recovery occurs.
The [paired stock inputs]($PHASE1/ball/rounded/history-dev-history.json) and live follow-through distinguish replaying isolated calls from a sequence of actual impacts.

## Independent checks after the freeze

The [selection and seed plan]($PHASE1/ball/rounded/FREEZE.md) was sealed before validation.
The [full score]($PHASE1/ball/rounded/validation.json) contains per-family counts and complete input hashes for the saved starts.
Mirrors, roster permutations and shared standing controls are paired observations.
The totals below do not represent independent match samples.

| Version | Correct first-contact classifications of 156 | Wrong added hits | Missed hits | Correct motor choices of 528 |
| --- | ---: | ---: | ---: | ---: |
| Stock | 104 | 28 | 24 | 298 |
| Earlier flat support | 130 | 16 | 10 | 298 |
| Round seven solver only | 116 | 28 | 12 | 386 |
| Cylinder with inherited ground chord | 156 | 0 | 0 | 346 |
| Geometry with refined turf timing | 156 | 0 | 0 | 346 |
| Standalone passive correction | 104 | 28 | 24 | 442 |
| Combined | 156 | 0 | 0 | 528 |

The 156 signed sweeps include 78 hits and 78 misses.
The 528 motor choices include 230 passive touches, 144 strikes and 154 misses under the combined model.
The ground-only correction adds 144 reachable passive responses while preserving all tested positive incoming kicks, strong strokes, standing shots and ordinary passive contacts.
It inherits the 48 powered ground departures and misses 38 raised catches.
The only geometry arm with the original turf chord still has twelve late entries in the sweep panel.
The full version does not.

The independent [sweep reference]($PHASE1/ball/rounded/reference.mjs) samples actual partial free advances from the original state, refines potential minima and bisects the earliest crossing.
It computes the nearest point on the solid by clamping coordinates.
It uses a separate positive-clearance witness for an opening overlap.
This checks the contact search against the shared integrator and does not validate the integrator against a measured football.

- All 192 event races passed, comprising 64 line cases, 64 genuine post-return cases and 64 shifted spinning trajectories.
  Half of the 192 were actual contacts.
- The shifted arrivals moved by at most 0.0014 microseconds on the measured paths.
  The old flat model misclassified 92 of the 192 races.
- All eight independent drops settled and released.
  All 48 non-intersecting cap transfers passed, including 16 with no gap, 16 with a 1 mm gap and 16 with a 120 mm gap.
- All 720 signed-distance probes passed the normal, separation, compliance and spring checks.
  All 320 loaded offsets stayed loaded and all 80 fully clear recovery controls retracted.
- The 128 prescribed pressure runs produced 740 raw impulses at 484 instants, including 238 above the side.
  There were no early fresh loads, open prior loads, retained penetrations beyond 2 mm, ordering differences or guard failures in that panel.
- Four contacts after 100 ms were genuine returns with positive closing speed.
  Every prescribed pressure path released by its endpoint.
- The original asymmetric pinch still produces five raw impulses per run with one open prior reaction under the unchanged caller.
  The fixed control was repeated in both batches.
  No zero-tolerance solver was substituted.

See [race outputs]($PHASE1/ball/rounded/fresh-edges.json), [signed surfaces]($PHASE1/ball/rounded/fresh-signals.json), [cap transfers]($PHASE1/ball/rounded/fresh-transfer.json), [pressure batch one]($PHASE1/ball/rounded/fresh-p1-pressure-summary.json), [pressure batch two]($PHASE1/ball/rounded/fresh-p2-pressure-summary.json) and [the independent contact audit]($PHASE1/ball/rounded/audit.txt).
