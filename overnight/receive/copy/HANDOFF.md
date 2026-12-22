# Project 12. Corrected research export

**Keep the default controller.**
This packaging repair removes TS2322 from the exported scorer and earns no gameplay promotion.
The [earlier decision](../moving/HANDOFF.md), [original patch](../moving/receive.patch), tested worktree and prior evidence are unchanged.
The original export still reproduces the type error.

## Which patch to use

- [receive.patch](receive.patch) is the corrected, self-contained 17-file patch for fa0d8af952a83b95c6d4e3617247448be6d6aa90.
- [focus.patch](focus.patch) contains only the scorer correction and regression assertions for a copy that already has the previous moving/receive.patch applied.

Use one route.
Both produced the same 133-file source export, including the dependencies and tests needed by this check.
The corrected and original exports differ only in research/phase1/receive/study.ts and research/phase1/receive/receive.test.ts.
The original controller bytes match in both.
No patch was applied to the assigned checkout.

## What changed

The original scorer returned the expression focus && path(...) for travel.
An empty identifier therefore returned an empty string.
The aggregate at study.ts:93 expects a number or undefined, and the receipt logic already treats empty focus as omitted.
The corrected expression at study.ts:57 explicitly returns undefined for either undefined or the exact empty string.
Every nonempty identifier still goes through the same path measurement.
The change uses no type assertions or weakened types.
The test reuses the existing closing-defender replay.

## Verification

1. The [original strict check](original-strict.log) failed only at study.ts:93 with TS2322.
   The [new regression on the old scorer](original-focus.tap) failed with empty travel instead of undefined.
2. The clean corrected export passed the same strict check on all 16 research TypeScript files with [no diagnostics](corrected-strict.log).
   The [affected tests](corrected-tests.tap) passed 32 of 32, with no skips.
   The [command ledger](jobs.jsonl) gives exact working directories, compiler flags, test paths, return codes, charged CPU and active group times.
3. The [comparison](comparison.json) used seven stored observations from the original run, including a miss, a slow receipt, a competing touch and both sides of a gain and a loss.
   The [comparison code](compare.mjs) reads existing recorded players, requests, events and 120 Hz samples without calling the simulation.
   All focused scorer fields matched their archived values.
   Both exports returned identical results for the runner, another real player and omitted focus.
   Empty focus now matches omission in every field.
   The prior empty-string travel was the only changed value.
   Mixed summaries and the existing failure on an unknown nonempty id were preserved.
   The loss on 9862012 and gain on 9862009 remain.
4. The [audit](audit.json) compared all files produced by both routes and verified forward and reverse applicability.
   [Initial digests](preserved.json) cover all 17 worktree patch paths and 97 earlier output files.
   These were checked again before removal of the disposable copies.
   [SHA256SUMS](SHA256SUMS) covers this package and the previous moving patch.

No new gameplay data, rollout studies, controller tuning or timing benchmarks were performed.
Only existing affected test fixtures executed the simulation.
The original no-promotion result stands.

## Reproduction

The assigned checkout is $EXPERIMENT_CHECKOUT at the base named above.
The shared installation in ~/Desktop/Footbal-Manager/node_modules was used read-only.
No dependencies were installed.
See [commands.py](commands.py) for the exact archive, copy, edit, diff, application, compiler and verification commands and [feedback.json](feedback.json) for the decision record.

For a repeat, run from the same assigned checkout and use a fresh output folder with the original moving folder beside it.
Copy only commands.py and compare.mjs into that new folder.
The script creates evidence exclusively and expects the earlier worktree and patch to remain aligned.
Use the following invocation for each stage in order, stopping on a failed admission or check.
The original and red stages require the expected failures and report success only when reproduced.

```sh
root=$PHASE1
run_receive_copy_check() {
  ~/.local/bin/agent-process run --name phase1-receive-copy --ttl 110 -- \
    python3 "$root/slot.py" python3 "$out/commands.py" "$1"
}
run_receive_copy_check original
run_receive_copy_check red
run_receive_copy_check package
run_receive_copy_check compare
run_receive_copy_check audit
run_receive_copy_check finish
```

Set out to the fresh folder before using those commands.
Each stage uses the shared low-load admission check, one slot and a 9.5 s payload guard.
The final stage removes only the temporary source exports and verifies the checksums.
The job ledger separates admitted computation from the external queue wait.
