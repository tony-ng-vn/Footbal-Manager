# An off-ball hand crossing limits the first-touch claim

**Keep Away 6's 2201 arrival conditional.**
The original off-ball thigh warning was too early.
At release the complete swept boxes of Away 7 and Home 11 were at least 30.324 mm apart.
All 231 pairs cleared the clipped release interval.
A different pair did intersect before the ball reached its first material surface.
At 5.312671908 s a native Three pose puts an edge of Away 11's right hand through Home 7's right arm near the elbow.
The crossing point is 6.558 m from the ball in the pitch plane.
The [exact witness](direct-proof.json) and [second native sample](crossing.json) are positive evidence independent of the earlier loose warning.

This is an offline geometry result.
It does not show that the arm contact changes the receiver.
Continuing the whole physical match through it requires a response the current measurement does not have.
The next decision is to test how this off-ball arm contact changes the two players' motion and support, then replay the same pass with the ball still independent.
Only a separate test with the response in place can establish whether the same first touch survives.

## What the clock supports

Times below are rounded.
The evidence files retain original step fractions and coordinates.

- The original strike at 4.715341770 s is an imposed release.
  The [old test](baseline.json) stopped immediately for distant thigh bounds.
- On the [four-piece path](refined-proof.json), every pair clears for 597.330 ms.
  First contact lies between 5.312671852 and 5.312672170 s on that path.
  The [one-piece path](principal-proof.json) puts it between 5.312701925 and 5.312702433 s.
  Each certificate uses its own endpoint poses.
  The roughly 30 microsecond shift exceeds either numerical bracket.
  No lower time for unrestricted nonlinear motion is proved.
- The direct pose is step 637 plus 0.5206289291381836, tick 106, zero-based substep 1.
  [Edge 1 of face 22003 crosses triangle 22349](direct.json).
  Neither player retains a plant through that step.
  Home 7's right anchor releases.
  Anchor state does not measure load or friction.
- On the separate fixed-interaction path the ball reaches Away 6's left sock at 6.171200328 s, about 858.53 ms after the observed crossing and 120.413 ms after the original stock comparison.
  The heel surface is still 3.958 mm clear.
  Neither foot retains a plant there.
  The result is an obstruction, with no credited boot contact, possession or continuation.

The primary scan includes all 231 pairs on 177 clipped intervals plus 176 boundary bridges, for 81,543 pair checks.
The refined scan includes 204,204 checks and removes the material reader's player distance cutoff.
The same sock face and time survive.
After the first unresolved interval only the independent conditional observer continues.
The count of later box checks is not a claim of strict clearance.
No future touch cue, pose correction or ball attachment was added.

## Does this transfer?

The [frozen method](freeze.json) was tested on the first eligible pass with exchanged and normal plans at seed 9894601.
The teams' initial roots and plans differ.
Both configurations come from the earlier study and share a seed.
Treat them as one paired challenge.
Two additional 2201 cuts kept their own original histories.
The [measurement summary](validation.json) preserves the earlier ball results and separates first failed intervals from positive evidence.

| Passage | Strict player evidence | Other branch with interactions held fixed |
| --- | --- | --- |
| Original 2201 | The native hand and arm cross at 5.312672 s. | Away 6 left sock at 6.171200 s. |
| 9894601 exchanged plans | The frozen check stops at 2.664808 s. A verified endpoint shows hand through shirt by 2.675000 s. | Away 7 left forefoot at 3.239777 s. |
| 9894601 normal plans | The affine pair crosses by 3.084104 s. The [native pair](base-diagnostic.json) crosses by 3.087885 s. | Away 7 right forefoot at 3.131823 s. |
| 2201 negative control | All 39,963 pair checks clear. | Both observers miss through 8.770132 s. |
| 2201 pressure | The frozen check stops at 9.817714 s. A verified endpoint shows forearm through hand by 9.825000 s. | Miss through 10.941667 s. |

On the normal plans, [the two specific faces at the affine upper time](base-native-proof.json) had no direct positive.
A different pair of faces intersects on the native rig later in that same step.
The timestamps are specific to their motion models.

The two budget-limited leaves do not themselves prove a collision.
The [supplemental endpoint checks](endpoints-proof.json) used matching sampled knots to give upper bounds on the same one-piece paths.
The [audit](AUDIT.md) gives the exact clock, material, support, assumptions and frozen versus supplemental results.
The [rounds](feedback.json) retain failed hypotheses and negative checks.
The [Tight Inclusion study](https://continuous-collision-detection.github.io/tight_inclusion/) motivated the refusal to clear a whole interval with a missed instantaneous edge test.

## Handoff and replay

The assigned checkout is `$EXPERIMENT_CHECKOUT`.
Its branch remains `t3/football-47-did-two-players-really` at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
Changes are uncommitted research under `research/phase1`.
The new code occupies only `research/phase1/mesh`.
The verified incoming 41 files occupy the transfer and later directories.
No gameplay change, installation, browser, GPU or remote write was made.

| Patch | Apply to | SHA256 |
| --- | --- | --- |
| [Full](mesh-full.patch) | Clean fa0d8af | `dddb6cd79e33f3b49ef223264c3e2a6a14308a7d41d4b9ad63f079bb0de96d78` |
| [Increment](mesh-increment.patch) | After the supplied [later-full patch](../transfer/later/later-full.patch) | `6589ba3061890dd5ed9c695524344bea659dbce122da44531d491e711730c20c` |

Use one route only.
The predecessor patch SHA256 is `7924597e8b21d95ab5e05b1b9873240e2eb781302f4067226dabde1913862d43`.
Both [verified patch routes](patch-proof.json) yield tree `42a97f8c7314738e00c3fe8c962f70199aac6cf6` and reverse cleanly.
The [checks and recovery notes](CHECKS.md) describe the readers, command history, failures, resource guard and portable reproduction.
The focused suite passed 46 Node tests and two portable Python tests.
The [fresh stock run](checks/challenge-window.txt) reproduced the full primary result and proof byte for byte.
The complete project shipping suite was outside this experiment.

For a later authorized local reproduction, run a single case under the shared limiter using the [replay wrapper](replay.sh).
The first command below verifies the evidence and the second compares the native witness.
Both examples assume an existing installation and the assigned checkout.

```sh
M=$PHASE1/mesh
bash "$M/replay.sh" verify
bash "$M/replay.sh" direct
```

Use principal for the full receipt-based sweep or stock for the independent regeneration.
The [checksum list](SHA256SUMS) covers every saved file except itself.

The [CPU ledger](cpu.jsonl) records charges and queue failures under the shared single-slot guard.
All 19 feedback rounds, including the repeat and negative checks, are retained.
The largest admitted measurement took 14.425 seconds of wall time.
The accounting reserves wrapper and final verification work within the 135 CPU second budget.
