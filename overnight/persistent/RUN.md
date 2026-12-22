# Reproduce the frozen result

## In the assigned checkout

The original review base is `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The experiment used the existing checkout, Node v26.15.0, Python 3, Git and the local read-only TypeScript 5.9.3 installation.
There is no installation, remote fetch or commit step.
Run from the repository root.
Each local computation below goes through the existing low-priority one-slot limiter, 45 s process TTL, 40 s inner ceiling and CPU log.
The wrapper reserves time near the end of its allowance and stops if it cannot admit another batch.
Do not retry a rejected admission in a loop.
Do not start an entire new study under the original remaining budget.

~~~bash
cd $EXPERIMENT_CHECKOUT
P=$PHASE1
O="$P/persistent"
git status --short --branch
git rev-parse HEAD
"$O/run" evidence-check python3 -B "$O/verify.py"
"$O/run" patch-check python3 -B "$O/portable.py"
~~~

The first command under the limiter checks the evidence, including each saved rejection, existing tests and the manifest.
The second needs only [the portable runner]($PHASE1/persistent/portable.py), [the two-boot probe]($PHASE1/persistent/reproduce.mjs), [the one-boot extension]($PHASE1/persistent/bearing-repro.mjs), [the full patch]($PHASE1/persistent/full.patch), [the solver patch]($PHASE1/persistent/solver.patch) and [their digest file]($PHASE1/persistent/FREEZE.json) alongside the checkout.
It materializes only the changed modules and tests under ignored artifacts.
Unmodified imports point to this same checkout.
Node runs the patch tests serially with no lab resolver or other trial dependencies.
The script does not modify the real index, tracked code, tests, dependencies, or any other checkout.
Its temporary directory is removed on exit.
The observed output is [portable-plus.log]($PHASE1/persistent/portable-plus.log).

Expect 11 solver tests and 24 full patch tests to pass.
The boot guard is then deliberately reproduced at 16 and 32 splits for the opposing pair and 32 and 64 splits for the one-boot constant-speed support.
The 2 mm spare-travel partners have one and zero groups respectively at every split.
This command succeeds only when that contrast can be reproduced.
After a future fix, a green run of that diagnostic would mean the failure persists.

For a short repeat against the existing applied files without running tests, the following uses [the scratch runner]($PHASE1/persistent/mount.mjs).

~~~bash
"$O/run" restore-check python3 -B "$O/restore.py"
"$O/do" reduced verified "$O/bearing-repro.mjs"
~~~

The [restore check]($PHASE1/persistent/restore.py) uses temporary paths under `artifacts/phase1/persistent`.
It checks SHA-256, applies the two direct patches and each prior arm, and verifies that combining the prior full patch with the incremental patch produces the identical nine source and test files.
It checks reverse application byte for byte and guard statements including initialization.
It creates only absent scratch variants and refuses an existing content mismatch.
The direct frozen patch files are portable.
The historical lab replay additionally depends on the sibling data below.

## Patch choice

| File | Apply to | SHA-256 |
| --- | --- | --- |
| [solver.patch]($PHASE1/persistent/solver.patch) | Reviewed base only | `9a28ff7fd29a57ce49bb21e09f078a3a7c4340b2daf62bb1d9e47b178608e9ed` |
| [full.patch]($PHASE1/persistent/full.patch) | Reviewed base only | `2fae8736f28a48b1692120b1f0c9f2f67228480394f589c2a895d001ba8f63c7` |
| [after-both.patch]($PHASE1/persistent/after-both.patch) | Reviewed base plus the exact prior compression.patch | `8b794aa30f071c2606dc08a68e9cc83a244d9091e691feba1b81904c3eab6067` |

Choose one path.
The full patch contains the solver and all caller dependencies.
It also contains the tests.
Do not stack solver.patch with full.patch or apply after-both.patch directly to the base.
The solver-only patch adds the compression and support stages, the recovery function, the compatible frame impulse and two test files.
Its contact caller is the unchanged base caller.
The full patch changes `src/small-match/rules/{compression,contact,frame}.ts`, adds `pressure.ts` and `support.ts` in that directory, and adds `tests/{compression,persistent,pressure,support-reentry}.test.ts`.
The existing effective masses, ankle, turf, boot shape, motor and referee interfaces remain in place.
The full patch is a rejected laboratory candidate.

## Exact archived dependencies

The [prior manifest]($PHASE1/compression/PATCHES.json) names all file-level hashes.
The baseline comparisons additionally use these three published scratch patches.

| Prior arm | Patch | SHA-256 |
| --- | --- | --- |
| Solver | [compression-only.patch]($PHASE1/compression/compression-only.patch) | `e6858459909888bc95b58fde99b18157a691ee59f85600ea40f34224a9290afb` |
| Touching caller | [caller-only.patch]($PHASE1/compression/caller-only.patch) | `6275e44e9d6f15eb8057994eeb31e9de087328aeb04367ebc4db0d25e7f230ca` |
| Combined | [compression.patch]($PHASE1/compression/compression.patch) | `1f9dee4e3a3c5d732a3065b722328f6dcb90566139fa2eba61bae329d842e1a9` |

The prior lab modules are `compression/{lab,stress,angles}.mjs` and `compression/caller/{trace,controls,crossing}.mjs`.
The tables and input data are `compression/negative-1176.json`, the pressure, ceiling and oblique tables in `compression/caller`, both histories and all four arms in `compression/caller/paths`, and `compression/caller/tapes/{burst-starts,height-free-r9-83167}.json`.
The [analytic reference]($PHASE1/receipts/pinch-ideal.py), [receipt]($PHASE1/receipts/pinch-ideal.json) and [six witness inputs]($PHASE1/ball/rounded/witnesses.json) remain read-only.
[DEPENDENCIES.sha256]($PHASE1/persistent/DEPENDENCIES.sha256) covers the exact sibling files relative to the exchange root.
No rounded or floor candidate is imported.
The original fit and adversarial rounds are in [the development archive]($PHASE1/persistent/development.tar.xz).
[HISTORY.sha256]($PHASE1/persistent/HISTORY.sha256) lists the 309 exact member digests.
The last successful chronological readouts are [final-readout.txt]($PHASE1/persistent/final-readout.txt) and [final-tables.txt]($PHASE1/persistent/final-tables.txt).
The archive preserves the earlier versions for comparison.

## Replaying each suite into new output

[recheck]($PHASE1/persistent/recheck) provides the commands for the full study under a separate authorized resource allowance.
Each invocation runs just one suite and stops on an error.
Prepare a fresh name once, for example `followup1`, and pass it on every invocation.
The new output lives under `artifacts/phase1/persistent/rechecks/followup1` in the same checkout.
It never overwrites the original evidence.
The metered runner continues accounting for prior use in [cpu.jsonl]($PHASE1/persistent/cpu.jsonl).
The setup, original two-boot smoke and core suites were themselves rerun using the name `local`.
The final setup, both diagnostics, the two independent work references and all reduced witness cases were rerun as `closed`.
[That rerun]($PHASE1/persistent/closed-witnesses.log) matched five saved data files byte for byte, and [the smoke check]($PHASE1/persistent/closed-smoke.log) matched both axial stop files.
The one-boot extension also passed the separate portable reproduction on the applied patches.
The longer suites were measured individually before this convenience wrapper was written.

~~~bash
"$O/run" prepare-review bash "$O/recheck" followup1 prepare
"$O/run" smoke-review bash "$O/recheck" followup1 smoke
"$O/run" core-review bash "$O/recheck" followup1 core
~~~

The same syntax selects each other suite.
For example the 120-pinches batch is

~~~bash
"$O/run" pressure-review bash "$O/recheck" followup1 pressure
~~~

| Suite | What runs |
| --- | --- |
| `tests` | Both targeted serial test sets and noEmit with shared TypeScript through the read-only compiler host. |
| `baselines` | The four previous arms, original 72-step pairs, pressure guard exceptions and 1176. |
| `law` | 900 direct impacts, 2,700 stage checks and 600 angular controls with the solver-only arm. |
| `ideal` | Translation-only comparison, one-parameter sensitivity runs and the high-precision calculation. |
| `pressure` | Six cuts and four sign/order partners on all 120 published pressure inputs. |
| `other` | Ground, oblique and 42 fixed controls with the same partners. |
| `audit` | One- and 32-part detailed per-group and continuous-work ledgers. |
| `pairs` | Fresh and external cases on the three matched arms plus 200 irregular development inputs. |
| `live` | Independent fixture continuations and fresh runs including observer repeats. |
| `chronology` | Conditional input, gap, interval and dense-observer audits after pressure, other, pairs and live. |
| `witnesses` | All six external inputs, the reduced ankle cases and the one-boot continuous work check. |
| `cost` | Local timing on precloned natural, loose and pressure inputs. |
| `compare` | Deterministic file comparisons after the preceding suites, excluding timing and logs. |

The command ledger records the original named batches and paths, actual CPU, wall time, exit status and cumulative conservative charge.
It includes failed test-first experiments and corrected harness attempts.
[CORRECTIONS.md]($PHASE1/persistent/CORRECTIONS.md) identifies superseded instrumentation.
[package.py]($PHASE1/persistent/package.py) is the original one-time exporter and refuses to overwrite the frozen patches.
Reconstruction uses [restore.py]($PHASE1/persistent/restore.py).
