# One instruction

**Keep this as an offline replay for review.**
Open [One instruction.html](<One instruction.html>) on its own.
It contains the samples, maps and controls.
No server, network connection, external assets or game installation are needed for playback.

The page opens at 10.75 s, the first different instruction to Dani Sol.
Use Play for the consequence, or Rewind and Play to see the approach pause at that instruction.
First and Next jump both pitches to the same event time.
Use the slider for individual physical samples and events, or -1 and +1 for decision ticks.
All 22 shows the analyst's pitch.
Sol's view uses only the player's recorded estimates, gaze and own pose for the map, plus his request.
The time buttons below it are analyst information and selecting one returns to the close-up.

## What changed

These are selected examples from prior development scans.
They show consequences under this model and cannot rank the plans.
The manager changes just one scalar in one team's starting plan before kickoff.
Each pair retains its seed, opponent, ends, kickoff, rules, pitch, coaches, abilities and 22 players.
Both runs use the same deterministic live simulation from kickoff.
No coach changes a setting inside any displayed clip.
After the first clip, at 15 s, the home coach changes support from 1 to 4 in the 0.65 run.
That later response is included in the full digest.

| Opening | Starting field | First instruction | Changed outcome |
| --- | --- | --- | --- |
| 83167 | Home passing directness, `plan.direct` 0.32 to 0.65 | Dani Sol at 10.75 s, tick 215 | Owen Dale gets the first contact in B. |
| 83167 | Home pressing intensity, `plan.press` 0.64 to 0.86 | Jo Arlen at 3.05 s, tick 61 | The first two touches stay the same. |
| 9898009 | Away passing directness, `plan.direct` 0.65 to 0.32 | Zaki Noor at 4.90 s, tick 98 | Different teammates receive the ball. |

### A pass under pressure

Home 10 Dani Sol is 0.715 m from Away 8 Owen Dale.
At 0.32, Sol strikes toward Home 2 Nico Reed at 10.90385 s.
Dale touches next at 11.52500 s.
At 0.65, Sol moves to set up a pass to Home 8 Nils Beck without requesting a swing.
Dale touches first at 11.07242 s and Sol touches back at 11.33086 s.

Sol has an identical private input across both branches at the decision.
His ball and Dale readings are current.
He sees eight other players, tracks twelve from earlier sightings and lacks a reading for one.
Reed is in sight and Beck was last seen 0.60 s earlier.
The first request uses an 11 m/s boot swing in A.
The actual post-impact ball speed is 3.237 m/s.
The strike does not complete the requested pass.
In B, Dale's control entry at 11.03333 s comes from an earlier contact.
The first new impulse is at 11.07242 s.
Control, physical contact, a requested action and a completed pass are separate facts.

### A smaller immediate effect

Home 7 Jo Arlen is 5.53 m from Away 11 Malik Sarr.
The pressing target is 2.94 m from the projected ball at 0.64 and 2.61 m at 0.86.
Sarr makes both touches at 3.13345 and 4.10314 s in both runs.
After one second of Arlen's tighter press his position differs by 0.115 m and ball positions still agree.
The ball first differs in the 20 Hz frames at 4.25 s.

### Two different receivers

Away 7 Zaki Noor is 3.59 m from Home 11 Felix Lane.
At 0.65, Noor strikes at 5.95118 s under a carry request and Away 2 Sam Ellis touches at 7.35708 s.
At 0.32, Noor strikes a pass at 6.01767 s.
Away 6 Luis Reis touches at 7.24873 s and registers control at 8.36667 s.
Noor sees Lane and last saw Reis 0.20 s earlier.
In A he requests a pass to Ellis before changing back to carry at tick 119.
Only the active label and actual contact are reported.
No inference about which earlier command supplied power is needed.

## How the plan acts

[Pass valuation]($EXPERIMENT_CHECKOUT/src/eleven/decisions.ts:670) gives capped progress weight `0.09 + 0.15 * direct` and room after reception weight `1.75 - 1.2 * direct`.
For 0.32 to 0.65 these move from 0.138 to 0.1875 and from 1.366 to 0.970.
At the same aim and arrival the recorded benefit for Reed falls 0.698816 while Beck's rises 0.176853.
The [player]($EXPERIMENT_CHECKOUT/src/small-match/player.ts:191) also subtracts preparation cost and five times interception risk.
The separate recorded [score check](checks/corroboration.json) agrees on both aims, benefits and all four impulses.
The event log keeps impact speed separate from the requested swing.

The [press calculation]($EXPERIMENT_CHECKOUT/src/eleven/decisions.ts:202) sets the reaction allowance to `0.25 * (2 - press)` seconds.
Here 0.340 s becomes 0.285 s.
The 6 m/s running limit gives 0.33 m less space in this uncovered situation.
The observer checked the actual closeDown targets and the quarter-second private ball forecast.
The [lane screen]($EXPERIMENT_CHECKOUT/src/eleven/decisions.ts:567) is a different use of the press field.
The verification checks nine home and eight away pass options against their observed value changes and both pressing targets.

## Evidence and limitations

- [Evidence](evidence.json) contains actors, inputs, requests, benefits, complete stream digests, nearest opponents, first contacts, command changes and encoding errors.
- [Pilot](checks/pilot.json) matches all seven 24 s rows, five unique hashes, from [the exact reference receipt]($PHASE1/receipts/one-setting-p01.json).
- [Alternate](checks/alternate.json) includes 9898021 where Home 11 changes aim at tick 369, then movement at 385.
  The shared touch at 18.95041 s would be missed by starting at movement.
- [Frozen challenge](checks/withheld.json) matches the baseline and all four setting streams on 9898031, withheld from this work until the source freeze.
  This start had been scanned by the lead.
  Two first requests occurred after the reference summary's tick 400 cutoff.
  [Supplemental checks](checks/late.json) compare the late observations and contacts against plain replay within the full 24 s.
  One arm has only a single subsequent contact in that window.
- [Offline check](self-check.json) covers 2,598 actual physics samples, 438 private observations, 58 contact events, 75 event jumps, 12 playback runs at four speeds, 29,106 camera checks and all three automatic pauses.
  The [final panel sweep](checks/panels.json) found no missing featured marker or label across 1,726 opening panels and 10,356 contact panels at 863 dimensions.
  The [copy check](checks/integrity.json) covers a standalone copy in a path with spaces, two corrupted copies, identities, timing and all 9,198 other-player readings.
- Same-setting runs were identical.
  Changing only home width from 1.04 to 1.00 gave a repeatable different stream, with the first request change at tick 28.
  Wrong actor, incorrect digest, a second plan edit, reversed ends, stale input and reversed contact order were rejected.
  [All 34 targeted tests](checks/tests.tap) passed serially.

A raw digest hashes the concatenated `JSON.stringify(sample)` values for all 481 samples from tick 0 to 480, without delimiters.
The normal match path was checked separately from the diagnostic import.
The observer attaches readers to the game's existing [stream inspector]($EXPERIMENT_CHECKOUT/src/small-match/engine.ts:259) and [private observation callback]($EXPERIMENT_CHECKOUT/src/eleven/match.ts:117).
The read-only option callback identifies a pass only by a unique aim at the original chosenAt tick.
The resolver is removed before play.
There is no alternate engine, extra outcome rule or injected game command.

The clips use every live 120 Hz body and ball sample and a separate 20 Hz decision stream.
The camera is shared between branches.
Between updates, the map holds the last actual body sample and uses the exact [event location]($EXPERIMENT_CHECKOUT/src/small-match/engine.ts:163) at impact.
There is no interpolation across a strike.
The largest stored horizontal position error was 1.409 mm or less.
Physical headings are stored to 0.0001 radians.
The map projects the ball from above and stores sampled height separately.
It uses enlarged markers, which can overlap on the full pitch.
The simulator has one effective boot per player.
No articulated leg or exact impact pose is inferred.

The first trial overturned the expected completed pass.
The ground-only encoding failed on 0.000532 m of clearance.
A startup check failed before the first clip loaded.
Narrow labels and mismatched clock precision failed later checks.
All are retained in [the feedback array](feedback.json) with the [selection protocol](protocol.md) and logs under `history`.
An additional Python report initially counted the actor's own slot as missing.
That superseded report is labeled `integrity-includes-self.json`.
The corrected audit agrees with the unchanged HTML and generator.

The earlier post-atlas comparison informed the shared clock and event navigation.
The existing episode and watch evidence informed the separation of requests, contacts and controls.
The [MDN animation clock reference](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) motivated using callback timestamps instead of counting display frames.
The [W3C slider guidance](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) informed the native range, readable time and independent step controls.

## Reproduction

Assigned checkout `$EXPERIMENT_CHECKOUT`.
Branch `t3/football-46-what-one-instruction-changes` at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The [tool source]($EXPERIMENT_CHECKOUT/research/phase1/manager/README.md) is under `research/phase1/manager`.
The checkout already has [Joint.patch]($PHASE1/Joint.patch) applied once.
The seven original game and test files match their pinned bytes.
The original Joint SHA-256 is `9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7`.
The pilot receipt SHA-256 is `e1d5650add629d9236ba2ce6266a0fb06c09a288c64b4db4aa0ce36a32e488ed`.
The live checkout, shared dependencies and Git index were left alone.
No commit, push or publication was made.

Choose exactly one patch for a later clean review.
The [complete patch](manager.patch) is for the reviewed base alone.
It begins with the original Joint bytes.
The [tool-only increment](increment/manager-only.patch) is for the base with Joint already applied.
It adds 13 files under the research directory.
Never stack the two.
[Patch checks](patch-check.json) include strict forward checks against a disposable base index, reverse checks against the assigned checkout and a byte comparison of all new sources.
The full patch SHA-256 is `aeccbd06fa8f7c6eab24e8773e8f2bd4eb5b5a6cb1e63e8e8fe550723b1017e5`.
The increment SHA-256 is `ab91f187d8708faca13281df72f4b36c7e2e99b8fd0985d509dbc536acc98437`.
The 796,677 byte HTML SHA-256 is `8bfa612cb3eec8f984367145488be41fa68075456084bcce1f3ca55228c3565b`.
The original freeze is in [frozen.sha256](frozen.sha256).
Strict whitespace validation required moving a single trailing newline from app.js into the template after the code insertion.
[The correction check](format-check.py) recovers all original hashes by reversing that move in memory.
[The delivered source](delivery.sha256) produces byte-identical HTML, evidence and self-check output.

Run from the assigned checkout, one command at a time through the shared guard.
The first command only uses the exported files and local Node and Python.
The second regenerates the simulation for comparison and verifies both patches and the focused tests.
The third reproduces the supplied receipts and supplemental checks.

```sh
O="$PHASE1/manager"
bash "$O/run.sh" check-copy bash "$O/verify-delivery.sh" offline
bash "$O/run.sh" check-game bash "$O/verify-delivery.sh" capture
bash "$O/run.sh" check-streams bash "$O/verify-delivery.sh" receipts
```

For a new export, create an empty output directory and run the generator through the same guard.

```sh
out=$(mktemp -d "$O/replay.XXXXXXXX")
bash "$O/run.sh" new-export node --single-threaded research/phase1/manager/generate.mjs "$out"
```

Node is 24.13.0.
The work began on December 22, 2026 at 05:38 Central.
The final checks and file organization finished at 06:30 Central, about 52 minutes after the start.
The guarded budget charge was 74.994 s out of 117 s.
The longest admitted check was about 10.33 CPU seconds.
The ledger also includes final file organization and integrity checks.
The local coordination reference matched the read-only remote at `38e33b92d94c68ce96c3c90715a6892daf056bcf`.
The [admission record](cpu.jsonl) uses the larger of admitted elapsed time and measured CPU, plus 0.20 s per job.
Queue waits are separate.
[Two early timeouts](queue-note.md) prompted a longer outer queue allowance while retaining the 29 s admitted limit.
The shared slot and pressure guard were unchanged.
No browser, GPU, server, Playwright or new installation was used.

## Next decision

Review the actual display at desktop and phone widths before considering any integration.
The Node tests cover the embedded JavaScript, event order and SVG coordinates.
Static CPU-only SVG samples were also examined.
Browser layout, native controls, keyboard focus and visual pacing remain for the lead's display review.
This is an offline study, separate from the live manager interface.
