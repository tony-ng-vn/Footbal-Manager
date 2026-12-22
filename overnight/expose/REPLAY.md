# Reproduce this local experiment

## Inputs

The assigned checkout is $EXPERIMENT_CHECKOUT.
It is already prepared on t3/football-49-can-the-corrected-runner at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Do not apply the patches again here.
Keep the existing Node 26.15.0, Python 3, Git and the neighboring shared slot.
No package install or build is needed.
The [ownership check](ownership.txt) predates all simulations.
The remote coordination branch still pointed to 38e33b92d94c68ce96c3c90715a6892daf056bcf at packaging.
The [source guide](SOURCES.md) explains why the existing game, prior drills and release measure were used.

For another authorized isolated checkout on the same commit, use a single patch as appropriate.
Leave the index at the reviewed base.
The [complete patch](full.patch) starts with the supplied validation patch byte for byte and appends only the 15 files under research/phase1/expose.
It contains 56 paths in all.
The [addition only](after-input.patch) requires the supplied patch to be present already.
Neither patch contains generated evidence.
All validation scripts in the supplied prefix are inert in this replay.
Do not run the validation dispatcher.

| Input | SHA-256 |
| --- | --- |
| Supplied validation full.patch | b60f6248cf99511412d145045b6ae0f779cb88ead7ca738c38754346ffcf2468 |
| Complete full.patch | 6f9e3723729d26e334c1dcd9d309832f9148c2e78e65ec71b23581dc24cae0e1 |
| after-input.patch | 6dc4f24fd06e2ea98a3396bec343ecd557825a7cdcbb834b7804e97eebe9a23f |
| frozen.json | 0b6e0fec5ab08c2a53ac0d2eda6a35939c06258df017c62ca60b3d3a0eea071b |
| Frozen 130-file tree | 4f3ca6717b6f5d7a0e6d99f6ca7c893e3a0fb10f988228bd882ee196a330efcb |

The [freeze](frozen.json) at 2026-12-22 12:47:30.719 UTC contains the complete configuration, protocol checksum, source hashes and version.
It predates the first new result at 12:48:12 UTC.
The frozen source refuses an unexpected signature, an unknown block, the wrong base or a changed protocol.
The run mode refuses to replace a block.
The verify mode regenerates the data from the start and compares the exact compressed bytes.

## Commands

The following commands describe future verification in the same local environment.
They do not write a new sample.
Use the [wrapper](replay.sh) with the folder in its current position.
The optional EXPOSE_ROOT selects another already prepared isolated checkout.
The offline archive and patch checks require the neighboring validation/acceptance/r4.json and validation/acceptance/full.patch.
The meter, draft logs, evidence files and freeze are left untouched by verification.

```sh
bash $PHASE1/expose/replay.sh --check
```

This checks the [manifest](manifest.sha256), recomputes all published tables from observations, checks the separate 2v1 archive and verifies both patch directions against HEAD's clean index and the current local files.
It does not start a game.

```sh
bash $PHASE1/expose/replay.sh --replay
```

This also runs the 37 scoped tests, regenerates the six frozen blocks one at a time and checks all five retrospective examples against their saved data.
It uses the existing single low-priority slot, stops on a refusal and has a 22 CPU second ceiling for each batch.
A future replay needs its own time allocation.
Each matching run and verify digest appears in the corresponding log.
The initial project used the same underlying commands through agent-process, slot.py and [meter.py](meter.py).
The wrapper itself was syntax checked.
The individual tests, replays, table checks and patch checks were run through the metered path.

## What runs

- [starts.mjs]($EXPERIMENT_CHECKOUT/research/phase1/expose/starts.mjs) builds the seeded fixture and optional live opening.
  It rejects IDs outside 9898300 to 9898499 and checks body overlap, speed, field limits and boot clearance.
- [watch.mjs]($EXPERIMENT_CHECKOUT/research/phase1/expose/watch.mjs) adds probes in memory to tagged module imports.
  It supplies the engine's existing live start to the match and never writes game code.
  Every source replacement is guarded by a unique match.
  The pre-change support function is read directly from the base commit.
  It runs on copied private inputs and a copied phase to check the single old comparison's intent and resulting decision memory.
- [assay.mjs]($EXPERIMENT_CHECKOUT/research/phase1/expose/assay.mjs) identifies the earliest allowed decision from its prefix.
  The corrected path is factual.
  The paired path restores only the original sign for that player at that tick.
  It requires the same preceding frames and substeps, all private views, current physical state and every other command at the decision.
  No restart or reseeding occurs within a play.
- [score.mjs]($EXPERIMENT_CHECKOUT/research/phase1/expose/score.mjs) groups simultaneous impulses within 1e-8 s and rejects an intervening actor or stop.
  [score.test.mjs]($EXPERIMENT_CHECKOUT/research/phase1/expose/score.test.mjs) covers repeated passive contacts, simultaneous and illegal touches, a reused choice, a changed actor, exact time boundaries and censoring.
- [panel.mjs]($EXPERIMENT_CHECKOUT/research/phase1/expose/panel.mjs) defines the six fixed blocks and records actual substep, fraction, load, requested action, time, initial motion, release and subsequent events.
  A contact time in seconds equals (step + fraction) / 120.
  Decision time is tick / 20.
  The step index is zero based.
  First ball differences refer to the end of a physical step.
  A collision step records the velocity solver's application interval.
- [audit.py](audit.py) independently reconstructs the slot centre from binary64 input fractions, rechecks exposure and clock identity and scores the original event ledgers.
  [follow.py](follow.py) inspects the next actual actors through 5 s.
  [detail.mjs](detail.mjs) replays the [declared retrospective examples](DETAIL.md) against their existing hashes.
  See [corrections](CORRECTIONS.md) for the one derived field that was revised and checked.

## Reading or rerunning the early challenges

The [rounds](feedback.json) list inputs and the inner command for each stage.
For a future authorized development replay, supply fresh output paths and the same low-priority guard.
The early files are evidence and should not be overwritten.
The following inner commands are a reference for the wrapper environment, with LAB set to research/phase1/expose and OUT set to a fresh directory.
Run each in its own admitted slot.
For the first command choose one of trial, sighted, sprint, cross, rolling and phase as STAGE.
Keep the six development stages separate.

```sh
node --single-threaded "$LAB/run.mjs" "$STAGE" "$OUT/$STAGE.json"
node --single-threaded "$LAB/witness.mjs" "$OUT/cross.json" "$OUT/action-9898313.json"
node --single-threaded "$LAB/check.mjs" "$OUT/controls.json"
node --single-threaded "$LAB/kickoff.mjs" "$OUT/kickoff.json"
node --single-threaded "$LAB/recommit.mjs" "$OUT/kickoff.json" "$OUT/recommit.json"
```

The two controls files have different scopes.
The plain controls.json is development.
The compressed controls.json.gz belongs to the fresh frozen check.
The early examples are selected diagnostics.
Only the frozen six blocks and the five explicitly named retrospective traces underwent full byte comparison.
The scorer's [initial missing module](scorer-red.log), [overly strict text comparison](sighted.log) and [pre-run syntax failure](rolling.log) remain alongside the successful checks.
No admission failure or missing frozen block occurred.

## Cost and boundaries

The [cost ledger](cpu.jsonl) includes failed work, tests, ownership checks, audit, patch validation and all reruns.
The charge uses the larger of measured process CPU or time inside the slot plus 0.075 s per job.
This corrects for the shell-wrapped early retry whose descendant CPU was undercounted.
Use the last chargedTotal rather than adding the early running totals.
Waiting for the shared lock is outside each measured batch.
The last charged total was 78.883593 s.
The final manifest job has a separate 1 CPU second hard cap within the 85 s budget.
The maximum admitted batch was under 5 s.
The five second and twenty second game clocks are simulated time.
All work remained in the assigned checkout and evidence directory.
