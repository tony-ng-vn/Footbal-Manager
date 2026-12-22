# Checks and reproducibility

The [preflight log](checks/preflight.txt) verifies the reviewed base, all 125 files of the incoming manifest, 39 fixed inputs and the supplied SHA256 for later-full.patch before application in this checkout.
The verification also covers the original 2201 receipt, all 41 incoming source files, and a clean reverse-application check.
The [read-only coordination check](checks/freeze.txt) found the same remote commit as the earlier checks.
No coordination message was written.
The shared Three installation and frozen studies were used read-only.
The assignment stayed in its own checkout with no branch switch or staged change.
The existing untracked .entire directory was left alone.

The [focused suite](checks/focused.txt) ran 46 passing Node tests with no skips, covering the eight mesh tests plus the inherited later, transfer, body, turf and movement checks.
The [package checks](checks/package.txt) also ran the two portable Python tests and the eight mesh tests.
The extra [rational controls](test-proof.py) check a proper crossing, coplanarity, tangency, a near miss and an inconclusive boundary.
This local research check does not include a browser, GPU, package installation, performance benchmark or full shipping suite.

## Interpreting the earlier attempts

- The first [baseline comparison](checks/baseline.txt) incorrectly compared the full event against a condensed prior event.
  The corrected [baseline script](baseline.mjs) compares every stored field and separately matches the complete event against the archive that contains all fields.
  The [original failed comparison](baseline-red.mjs) is retained.
- The [first combined wrapper](checks/trial.txt) initialized two loaders in the same process.
  The geometry trial completed, then an assertion rejected a reused hook.
  Subsequent scripts execute in order.
  The [red check](checks/red.txt) reproduces the baseline before failing because the new geometry module did not yet exist.
- The [height trial](checks/height.txt) cleared the release.
  The [initial sweep](checks/initial-sweep.txt) and [column sweep](checks/columns-checked.txt) both left later intervals unresolved.
  The early cover and skinner copies in checks, the round3 source copies and the changed round4 files document those intermediate variants.
  Their changed imports and archived paths are historical snapshots, outside the frozen patch.
  Rerunning a historical wrapper against the final source would measure the final algorithm.
- An expired queue request never supplies a negative result.
  The [ledger](cpu.jsonl) retains queue timeouts and short admissions, including reservations for the two early attempts with no child meter entry.
  The [post-freeze check](checks/post-freeze.txt) used a short admission to reverify both patch routes, tests, direct signs and local brackets.
  The full passage computations use distinct later admissions.
  No command bypassed the shared CPU guard.

## Rebuilding the code

From a clean review checkout of fa0d8af use only [mesh-full.patch](mesh-full.patch).
Alternatively start with the verified [later-full.patch](../transfer/later/later-full.patch), then apply [mesh-increment.patch](mesh-increment.patch).
These routes are alternatives.
The assigned checkout already has the changes.
The [private-index verification](patch-proof.json) checks the paths, exact contents, forward application, reverse application, strict whitespace and identical effective tree using an isolated object store.
The [freeze](freeze.json) pins the effective source, the motion input, original measurements and the first ten rounds before opening the changed-start results.
The two configurations of 9894601 belong to a previously studied seed.
They test a frozen geometry method using different conditions and cannot estimate a rate across independent matches.

Node 24.13.0 and Python 3.14.7 were used locally.
The code needs no Python packages.
The research README in the patch describes the portable commands, including native direct replay.
The shell wrappers here record the original local paths and guard.
The archived run scripts create files exclusively and should not be used to overwrite any result.
The [local replay wrapper](replay.sh) compares a new temporary result and proof byte for byte, then removes only matching temporary outputs.
Use one [authorized case](replay-body.sh) at a time from this checkout.
The provided case choices are principal, stock, refined, direct, direct-earlier, plans, base, base-native, negative and pressure.
The stock choice regenerates the original 2201 simulation.
Use verify to recheck every file hash, the source freeze, numerical proofs, pair coverage, previous archive comparisons and linked evidence.
For example, with M set to this evidence directory, the following commands each use a separate low-priority guarded admission.

```sh
bash "$M/replay.sh" principal
bash "$M/replay.sh" direct
```

These replay commands leave the original run ledger unchanged.
A later repeat needs its own CPU accounting.
The shared guard may reject or time out a job before it starts.
A timed-out comparison is inconclusive.

## Repeated stock simulation

The [independent stock replay](checks/challenge-window.txt) regenerated both the ordinary game and its observation stream from the original seed without loading the compact receipt.
The full 17,633 byte audit matched principal.json byte for byte, including the raw unresolved lower interval, pose digest, all-pair digest, independent ball and support fields.
The 585 byte exact proof matched independently.
The temporary files were removed only after both comparisons succeeded.

| File | SHA256 |
| --- | --- |
| [principal.json](principal.json) | `e120d14741f2d327da262555341b5e67fa6d684c9c856f35b87bc56686e50b74` |
| [principal-proof.json](principal-proof.json) | `ba83efea7e3340308dcf7f7da73d3a30617f2b60cfef55467138a9187363cb25` |

## Supplemental checks

The active commands for this investigation, from the assigned checkout, are recorded in [feedback.json](feedback.json).
The reader for the frozen model is in the patch.
The following files document the subsequent independent checks without changing that model.

- The [direct pose check](direct.sh) uses the native rig at the candidate fraction and an earlier fraction.
  The [direct native proof](checks/native-proof.txt) also confirms the same edge and triangle coordinates as the independent whole-pair reader.
- The [conditional branch comparison](independent.py) checks the chronological selector, previous endpoint, first event and audit including the decisions hash.
  The [clock check](check.py) reconstructs all 231 pair identities and their hash, the clock continuity, bridge pattern, final fractional endpoint, segment counts and first unresolved leaf.
- The [diagnostic script](diagnostic.mjs) uses the inherited Three intersection search and stops at a first direct witness or the end of the current instruction.
  Its separate [exact reader](exact.py) requires opposite signed volumes, strictly interior weights and exact equality of the reconstructed point.
  The [endpoint script](endpoint.mjs) and [rational check](endpoints.py) additionally verify membership on an audited motion knot before identifying an upper bound.
- The [combined validator](validate.py) independently rechecks the measurement files and the frozen input digests.
  The [summary](validation.json) retains the frozen classifier and any supplemental endpoint proof as distinct fields.
  There are five passages and six all-pair scans, since two grids examine the same 2201 focus.
  The single-chord development trials, direct samples and repeat contribute no extra passage to this count.

## CPU accounting

Only explicit, short, serial CPU jobs ran through the shared low-priority slot.
The [guard wrapper](run.sh) gives each job a 32 second outer TTL including queue time.
The [meter](meter.py) bounds the admitted work to at most 28 seconds, further reduced when necessary for queue delay or the cumulative limit.
The ledger charges the larger of elapsed work time and child CPU, plus a per-job allowance.
Queue expirations without a child meter entry are retained with measured wrapper costs or conservative reserves.
An outer elapsed time just above 32 seconds includes the wrapper's timeout teardown.
It is not 32 seconds of admitted computation.
The [seal](seal.py) reserves three additional seconds before hashing the ledger and separately checks every file using both Python and the system shasum command.

## How to read overlapping terms

The strict record labels the first failure of geometric separation as unresolved.
The Python proof reports a proper intersection only if it finds exact strict signs on that same chord.
The separate knot checks were added after the changed cases and are reported alongside the frozen result.
A face at a re-posed interior fraction can disagree with the chord, so the direct and affine times are kept separate.
A held plant refers to the same retained support anchor at both motor endpoints.
A garment, a soft body and a joint have no mechanical contact response in this measurement.
The work tests whether the game can identify a first event on a specified geometry.
It cannot establish which contacts matter physically or that changing them would improve a game.

The [last complete check](checks/final-provenance.txt) confirmed the effective file digests, input archive, all six result records and five passages, supplemental proofs, documentation links, clean tracked state and unchanged read-only coordination head.
Charges through that check were 123.852 seconds including queue and wrapper allowances.
The longest admitted work took 14.425 seconds of wall time and 14.4402 seconds of measured CPU.
The final ledger includes the subsequent three second reserve for checksum generation, independent verification and a rerun of the numerical verifier.
