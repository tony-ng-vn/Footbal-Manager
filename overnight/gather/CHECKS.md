# Reproduction and scope

Everything here is a local diagnostic.
The checkout is $EXPERIMENT_CHECKOUT.
The branch is t3/football-40-let-a-receiver-keep-moving.
The reviewed commit is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The remote coordination tip checked read-only was 38e33b92d94c68ce96c3c90715a6892daf056bcf.
The patch contains only research/phase1/gather, including the runnable README.
There was no installation, render, commit, remote write or change to the original checkout.
The existing .entire directory was left alone.
The earlier runline handoff was available.
No runline corrections file was present at the last check.

## What was verified

- The [clean patch](gather.patch) is 124008 bytes.
  Its SHA-256 is 5b87226eb4ccf2fc29b78bde678194a050124598459f7b6aea9d6e499ba76c41.
  [Private-index verification](patch-check.json) applied it to the reviewed commit, checked every path and byte against this checkout, verified the 16 locked source files, then reversed to the original tree.
  The temporary index and Git objects lived under this evidence folder.
- The [lock file](locked.json) has SHA-256 c2b7f915ede3e91f98d801c39d770000a4fb8dcc410c0b4c22e20622a7272020.
  [The guard](freeze.py) checked the committed source tree, clean source files, runtime, controller, scorer, objectives and selection records before every batch.
  It was verified again afterward.
  The raw pass and pair data are val-base-0.json.gz through val-swap-1.json.gz, with a summary for each block.
- [All 56 targeted tests](final-check.tap) passed including 12 research tests, plus player, gaze, motor, engine and 11v11 outlet checks.
  [Strict TypeScript](final-types.log) passed on every lab TypeScript file using the installed compiler read-only.
  The full release suite and rendering were outside this local experiment.
- [Agreement with the original game](stock-agreement.json) includes four complete fresh opening prefixes of 25, 12, 41 and 17 seconds.
  The lab compared hashes of all 22 private observations and commands and every streamed frame, event and coaching change against ordinary match().
  The tests also check all three settings on 83167.
  Each experimental pair restores the engine, legs, 22 minds including sensor histories, search and support state, and coach samples.
  Its restored stock continuation must match the uninterrupted trajectory.
  It checks initial impulse, sensor equality, identical commands to divergence and all other instructions at the changed decision.
  If no instruction changes, the entire frame, physical ball and event sequences must agree.
  There is no statistical correction for a failed replay.
- The [development sight challenges](sight-r4.json) include five private states.
  Moving a rival to 1.3 m behind the observer preserved every decision in four available rear-cone tests.
  The fifth case had no eligible rear rival.
  Changing hidden ball and runner velocities preserved all five decisions.
  Removing a fresh rival image retained a 50 ms old track and changed none of the four isolated cases.
  The one changed choice also exposed four other runners.
  These are tests of access to inputs.
  They cannot prove that pressure was handled correctly.
- The [selection probes](sight-selection.json) separated the raw ball and runner velocity changes in all three replays.
  All six readings were invariant.
  Moving a rear rival preserved both available cases.
  Removing an observed rival changed no selection decision, with one extra track exposed in one case.
  In both sets, masking a ball image, suppressing felt contact and marking a spent leg separately produced no timing change against the corresponding stock input.
  Suppressing the very first felt cue also shut off the option for the full 1.2 s test despite that cue returning.
  Masked observations never entered a scored game.
- The case files retain only the nominated player's short decision trace, both actual event sequences, one decision menu per arm and hashes.
  Read the boot and body as the receiver's, even when a different player made contact.
  The [clarifications](CORRECTIONS.md) cover the early pressure description, time-window distinctions and transient reporting issues.
  Early failing tests remain beside the final green checks.
  The first loader check caught a local name shadowing the approach function.
  A module-local alias fixed it before sampling.
  A read-only runner type and a typed negative record fixed the strict compiler errors.
  The initial packaging check tried to parse the empty file receiving its own output.
  The completed check was written to a temporary extension before renaming.
  No failing experimental outcome was removed.

## Reproduction commands

Run from the checkout root.
The [command record](cpu.jsonl) includes argument vectors, unsuccessful checks, timestamps and measured CPU.
The original project guard used [go](go), the shared parent slot and [meter.py](meter.py) with a single low-priority job, one worker and a conservative charge for every invocation.
It capped each child at 36 s wall time and 35 s soft CPU time, with a smaller cap near the cumulative limit.
The largest admitted batch used 12.731 CPU seconds and 12.653 wall seconds.
Waiting for the shared slot used separate elapsed time.
Work started at about 10:39:47 UTC on 22 December 2026.
The holdout was frozen at 11:15:07 UTC.
The patch and primary evidence were verified by 11:25:15 UTC.
The last line of the CPU record includes final verification.
The work stayed below 175 CPU seconds and 95 minutes elapsed.

Use the exact commands in the [patched lab README]($EXPERIMENT_CHECKOUT/research/phase1/gather/README.md) with an authorized guard and fresh output path for reruns.
Do not overwrite these results or reuse the spent seeds for selection.
The existing ledger is nearly exhausted.
For a low-cost inspection set G to this evidence folder and GUARD to the permitted single-job wrapper.

```sh
L=research/phase1/gather
"$GUARD" python3 -B "$L/review.py" "$G/val-base-1.json.gz"
"$GUARD" python3 -B "$L/menu.py" "$G/case-via-9892516-base-56.json.gz" "$G/case-via-9892512-base-3.json.gz"
"$GUARD" python3 -B "$L/explain.py" "$G/case-via-9892502-flip-33.json.gz"
"$GUARD" python3 -B "$G/freeze.py" verify
"$GUARD" python3 -B "$G/check.py"
```

For regeneration, the six study invocations use the exact arguments in the lock file.
Generate selection and held reports with audit.py, then interpret.py.
The final code adds optional observational fields to the earlier exploratory reports and separate velocity challenges to the sight probe.
Compare the paired scores, menus, timestamps and hashes with the originals.
The unmodified historical streams remain in [the lead's receipt directory](../receipts/continuation-notes.md).

## Evidence that affected the design

The [earlier movement plan](../receipts/after-plan.md), [observed comparison](../receipts/after-notes.md) and [ball-space analysis](../receipts/space-notes.md) motivated a common window with a separate player-only result.
The [tempo](../receipts/tempo-notes.md) and [relay](../receipts/relay-notes.md) notes motivated checking a real delivery and what happened afterward.
Differences in competition, tracking and annotation make the Metrica counts unsuitable as event targets.
The [earlier hold comparison](../receipts/continuation-notes.md) ruled out repeating a one-command bypass.
The [runline result](../runline/HANDOFF.md) distinguished a prior retreat from what happens after impact.

The existing receiver-scanning anticipation lab suggested testing a mixed speed reading without giving the controller true velocity.
The small-match continuity and release studies suggested retaining a genuine moving contact, a direct pass criterion, blocked passes and residual strikes.
Those studies used different situations and their fitted values were not imported.

[FIFA's pressure drill](https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/build-and-progress/passing-circuit-receiving-under-pressure-and-moving-into-space.php) emphasizes body orientation, available space and the defender.
Its [match examples](https://www.fifatrainingcentre.com/en/game/tournaments/fu17wwcfu17wwc-24/2024/technical-using-a-first-touch-to-evade-pressure.php) support checking whether a touch actually escapes pressure.
I measured alignment and rival clearance and kept preparation before impact out of this comparison.
[Link and Hoernig](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0179953) distinguish acting on the ball from individual and team control.
This motivated reporting early actions separately from confirmation and later loss.
The [NimbRo approach description](https://www.ais.uni-bonn.de/~pallgeuer/papers/RoboCup_2018_winners_adult.pdf#page=6) is a useful engineering comparison for approaching a ball from a chosen side.
It supported checking a path via the existing waypoint instead of assuming straight travel.
No robot motion parameters were copied.
