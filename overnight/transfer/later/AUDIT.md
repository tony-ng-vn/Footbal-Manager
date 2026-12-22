# How to check the delayed arrival

Read the [chronological result](HANDOFF.md) first.
The [protocol](protocol.md), [decisions before opening the fresh cases](rules-before-fresh.md) and [source freeze](freeze.json) record the question and exclusions.

## Separate the historical event from the alternative

1. Start with the unmodified 11v11 game.
   Each of the 18 starts has 681 samples over 34 seconds and 4,080 motor updates.
   Compare the full observed event, sample and spin streams to stock, including sparse ball steps while a restart waits.
   Recheck the six original prefixes against [the archive](../original.json.gz) and the twelve historical configurations against the earlier selections and at-cut marker results.
   The old event supplies the clock for the cut and the identity label.
2. Start each new passage at the imposed outgoing ball.
   Rebuild fitted motion from kickoff using measured roots, local speed, heading, turn, causal private gaze and the original unassisted sampleBoots.
   Keep both legs' histories including retained support.
   The original motor's phase, plant and swing are checked against the old roots.
   Its single proxy boot does not specify the actual left and right gait phase, ankle recovery or impulse of the fitted character.
   No predicted or recorded touch chooses a leg path.
3. Test the remainder of the current command alone before recomputing decisions.
   Remove the incoming event's outgoing state, contact consequences, subsequent frames and even the next endpoint of the motor.
   The independently reconstructed motor uses only issued commands.
   On a clipped chord interpolate the complete two boot endpoints at the true fractions, then use the complete 1/120 s duration for their velocity.
   The ball starts at the actual incident and travels only the remaining time.
   The [first test](results/first.json) and [clipping checks](checks/clip-tests.txt) preserve this result.
4. For the reactive experiment load source-checked isolated copies of the engine integration and contact modules in memory.
   Replay the actual game through the release and keep all earlier genuine splits.
   Remove the virtual collision and its recovery, ankle adjustments, control updates, releases and new spent swings from the cut.
   Preserve previous real history and ordinary preparation, movement and coaching.
   Run official dry ball travel with the incident velocity, spin and ground interaction.
   Let all 22 players see the recomputed match at the next available decision.
   Assert equality of earlier commands, private observations, roots and ball states, and verify the last actual touch at each new decision.
   All 23,434 ball comparisons had zero measured error.
   The independently [withheld inputs](results/withheld.json) reproduced all three focal measurements and decision hashes.
   Removing the old split as a numerical control moved the first free endpoint by at most 46.642 nanometres.
5. Stop each reader at its own first obstruction, occupied start, entry, unresolved order, line or frame, or +250 ms.
   Missing input fails the probe.
   A possible kick response is checked on a disposable copy only.
   No computed outgoing ball feeds any other prediction.
   The strict result uses the earlier of a player warning and the material stop.
   Only the explicitly conditional reading can pass a player warning and retain the original motor interactions.
   The historical poses and decisions after the removed touch are unavailable in either reading.

## Why a boot marker can be wrong

The sphere reader sweeps 88 moving three-dimensional toe and heel markers with 55 mm radius against the 110 mm ball.
It independently minimizes relative chord distance.
The surface reader uses the original skinned body, both shoes and all non-shoe triangles.
It screens all players against the 2.1 m swept range and follows candidate material continuously, including crossings between clear keys.
It checks the moving triangle, normal, speed of the same barycentric point and both sides of entry.
Two microseconds of timing uncertainty or a competing surface within 0.05 mm blocks a credited boot.
The [refinement](results/refine.json) uses four partitions, depth 23, twice the curvature allowance and no actor exclusion.
For the 2201 sock the refinement evaluated 20,008 poses and matched the primary first time.
The motion allowance is empirical and an isolated extension-limit discontinuity remains possible.
A stable visual triangle establishes a geometric obstruction only.

All 231 player pairs also pass through the encounter study's root and swept limb screening, including shins, arms and both boots.
The [two 2201 warnings](results/paired.json) had no transverse mesh edge crossing at the warning instant.
A negative sample cannot prove continuous separation, so neither warning is cleared.
There were 3, 3 and 0 warnings within 2.1 m of the ball among the eligible original, historical and fresh sets.
Many warnings are far away.
Dropping all of them would add 24 apparent matching arrivals to each group.
This explains the gap between the strict and conditional counts.

The [shoe counterexample](../../shoe/r9.json) changes the first player in case 9868800 fixed from Home 8 by marker to Away 8 by material.
The [leg extension check](../../shoe/ik-limit.json), [support study](../../skinned/stance/HANDOFF.md) and [contact experiment](../../contact/HANDOFF.md) motivated the non-shoe veto, refinement and separate support report.
The earlier [receiving study](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af/research/contact/receiving.md) motivated retaining slow misses and rival arrivals.
The [online interception study](https://pubmed.ncbi.nlm.nih.gov/28538992/) motivated new observations at each decision.
[Continuous collision research](https://continuous-collision-detection.github.io/tight_inclusion/) motivated an unresolved state for uncertain order.
Neither source calibrates these footballers or proves the empirical curvature bound.

## Attempts to overturn the result

- [Early controls](results/controls.json) preserved a rival at -6.058 ms, an occupied start at -10.536 ms and a returning passer at -1,214.417 ms.
  A simultaneous stock segment was rejected before extension.
  A fresh opponent segment in 9894601 with exchanged plans stopped at Home 8's left forefoot at -142.984 ms while the old record named Home 9 as first toucher.
  Neither opponent is a teammate success.
- In [83167](replays/original.json) the first candidate was Away 11 at +58.471 ms with a prior limb warning.
  Home 10 arrived first on a different pass at +11.453 ms, retaining the original rival.
  The first strict gain in file order was 2201 Home 3 at +63.207 ms and the smallest original delay was 2203 Home 3 at +37.965 ms.
- The earlier 9885800 Home 6 action prediction reproduced exactly at -38.280 ms on the right toe.
  Its trajectory stops there.
  On the independent gait experiment for the same launch the left heel arrives at +186.495 ms.
  In the [historical replay](replays/heldout.json) Home 3 also reached Away 11's pass intended for Away 7 at +135.309 ms conditional on an earlier hand warning.
  To clarify round 9 in the feedback log, Away 7 was the recipient and Away 11 was the passer.
- [Perturbing Away 6 alone](results/role.json) from kickoff by quarter, half or three-quarter cycles or using the native clock changed 2201 to left forefoot first at +55.531 to +85.196 ms.
  The earlier player warning remained in every run.
  In 2203 only the primary and quarter shift survived, with non-shoe material first in the other three fixed-interaction readings.
  No phase was chosen to recover a hit.
- The [original challenges](results/challenge-original.json) and [fresh challenge](results/challenge-fresh.json) rechecked censored inputs, permuted identities and order after decisions, rotated material geometry and reflected markers with swapped legs and axial spin.
  They preserved the selected outcomes under those coordinate changes.
  The six gait changes use three phase shifts, the native clock and speed multipliers 0.8 and 1.2 for fitted gait only.
  The first fresh gain survived all six and removing the numerical split changed its time by -0.009894 microseconds.
  Independent whole-game changes reversed ends or exchanged the complete plans.
- The [fresh discrepancies](results/discrepancy.json) survived refinement.
  In 9894600 ends, release 11.205437 s, the right heel arrived at +58.872 ms while finer spheres missed by 3.151 mm.
  In the exchanged plans at 27.475959 s the right forefoot arrived at +88.701 ms and finer spheres called the left heel at +97.246 ms.
  Both already had earlier player warnings.
  In the base passage at 6.936158 s the other foot was just 1.042 mm clear, also under a prior warning.
  No same-interval competing player entry was observed by the full material reader.
  An opposing player can still win a later contest because the observation stops immediately.

## Reproduction evidence

The historical group uses 9885800 and 9885801.
The [range scan](checks/preflight.txt) and [final overlap check](checks/overlap-final.txt) found no conflicting use of 9894000 through 9894999.
Only 9894600 and 9894601 opened after the source and input freeze at 11:38:17 UTC on 22 December 2026.
Each uses normal play, reversed ends and swapped plans.
The source comprises the prior 20 files and 21 additional research files, including the tests and required measurement adaptations.
The [source provenance](reuse.json) records the borrowed material and encounter methods.
There is no need to apply the sibling patches.

| Check | Result |
| --- | --- |
| Reviewed commit | `fa0d8af952a83b95c6d4e3617247448be6d6aa90` |
| [Full patch](later-full.patch) SHA256 | `7924597e8b21d95ab5e05b1b9873240e2eb781302f4067226dabde1913862d43` |
| [Original patch](../transfer.patch) SHA256 | `3558b872a556a585ef0950982725fa45eb77d648d4d45b7a10b0aa51f20487a8` |
| [Increment](later-increment.patch) SHA256 | `f7eab4e144c1ad96e566c329c6cd51cb84bdff28b51d406a2e804e689c00144b` |
| Tree after original transfer | `48d8c6356c0d9416908e8398e8df456bc9cd5960` |
| Effective Git tree by either route | `82df867ac990300c6f754e17aca8ab1a8238ea37` |
| Effective source digest map SHA256 | `81044601ef663f955f0cd195dc8727e8b8c49fbcc86fe27c22fda29b363500c1` |
| [Freeze](freeze.json) SHA256 | `f6ba1772700bb20c84dafc2d0448366b82611238a5ff996df83b51ae20fa45da` |
| [Repeated focal file](checks/repeat-default.txt) SHA256 | `25119df5505114bcacbc1b8635cbe8410c424727b2735da8b1406195ff3edac5` |
| [Repeated fresh eight-file digest map](checks/repeat-fresh.txt) SHA256 | `84abfce239eb94d7730c65966b80870c452243d3ace25b1dd9436d207073e357` |

[Two private index applications](checks/package1.txt) checked strict whitespace, file lists, reversals and every effective byte with a temporary Git object directory.
The [patch proof](patch-proof.json) includes each anchor.
Maps use sorted keys, compact JSON and lowercase SHA256 values.
The [effective proof](effective-proof.json) also records the distinct stock, spin, selection, uncompressed run and gzip archive hashes.
The supplied local repeat uses Node 24.13.0, the existing Three installation, the reviewed motion file and the shared guard.
For a separate checkout the research README in the full patch explains how to generate fresh outputs without this evidence folder.

The [focused suite](checks/focused.txt) passed 38 checks before the small extension to retain earlier valid splits in one physics step.
The final frozen version ran the independent starts, challenges and both repeat modes.
The full project suite was outside this local experiment.
The failed module check, overwritten command snapshot, sparse-spin accounting assumption and initial log parser failure are retained in [red](checks/red.txt), [pilot](checks/pilot.txt), [ledger](checks/ledger.txt) and [proof](checks/proof.txt).
The fixes preserve the first command boundary, use actual rotation calls during restarts and read the final digest map from the repeat log.
The [corrected audit](checks/proof2.txt) verified all 110 prior artifacts, 20 prior sources, 41 final source files, 39 fixed inputs, 18 stock hashes, effective patch bytes, repeat files and coordinates.
It also found six same-step marker alternatives.
Every one involved the same player and had an earlier player warning.
The closest pair of marker candidates were Home 10's right and left toes 1.109 ms apart in 9894600, repeated with the ends reversed.
These are geometric roots on one chord before any hypothetical response.
They do not imply two contacts.

## Resource record

The [charge ledger](cpu.jsonl) records guarded local work in one shared low-priority slot, with a 36 second outer timeout and single-threaded computation.
An [interrupted check](checks/discrepancy-timeout.txt) spent most of its timeout waiting for that slot.
Its exact CPU use is unavailable.
The ledger reserves six seconds for it, and the [complete retry](checks/confirm-discrepancy.txt) measured both discrepancies.
The meter charged 132.874 seconds through the proof check, including the reserve, wall-time rounding and job margins.
The final checksum pass is separately logged under the same conservative 135 second admission ceiling within the 145 second budget.
Only that active log and the charge ledger are omitted from the [checksum list](SHA256SUMS), along with the list itself.
No browser, graphics capture, GPU, installation or remote write was used.
