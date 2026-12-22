# Joint Player Lab

[Open Joint](<Player Lab.html>) | [Watch the 12.25 s film](<Player Lab.mp4>) | [Open the original](<Player Lab - Original.html>) | [Review the pictures](REVIEW.md)

Keep this three-correction 11v11 experiment for inspection.
It changes plays.
These recordings do not establish better football.

All three files work directly from disk without a server or network.
The interactive files require WebGL 2.
The original is an unchanged copy of the earlier Watch package, built on fa0d8af.
The new interactive file computes seed 2201 locally, with the actual two teams, one ball and the existing skinned match scene.
The three other inputs are available as evidence and reproducible checks.

## Try the two situations

1. Select **Luis Reis** and press Play to follow his support run and pass.
   Pause on **First touch** and open **Inspect**.
   Luis sees the ball and asks to receive.
   The actual nearest opponent has closed from 4.0485 m to 1.3042 m in half a second, outside Luis's current sight.
   Choose **See Blue 10** at the same instant.
   Dani Sol sees Luis but his own last ball sighting is 0.10 s old.
2. Select **Ciro Luz** to follow the real recipient of Luis's pass.
   Blue 10 has closed from 3.1343 m to 2.3682 m at Ciro's receiving decision.
   Select **Challenge** to pause when Dani strikes.
   Ciro asks to chase using a ball sighting from tick 204, now 0.45 s old, with Dani 0.9781 m away.
   Choose **Next event** twice to see the separate touch and then recorded control.
   Four steps forward from Control reach 11.10 s, when Ciro has no ball memory and asks to scan.
   One step back shows the last retained reading at age 0.85 s.
3. In **All actions** select **Blue 10 / No contact / 10.50 s**.
   Dani requests a positive swing on ticks 203 through 210, with measured boot motion and no impulse in that interval.
   At tick 210 he asks for a 5.37495 m/s pass swing.
   Tick 211 is a chase with zero swing.
   A later request leads to the actual strike at tick 213.
   A second empty interval belongs to Red 11 on ticks 71 through 74.
4. For less pressure, select Red 11 at 3.0816 s with the nearest opponent 5.1959 m away.
   For a change of team, inspect Blue 6 at 17.7521 s with Red 9 later taking control.
   **What changed?** jumps to the changed Blue 2 reception and can save the actual browser event sequence.

Watch hides the private panel.
Click the canvas or Play to pause and resume.
R replays the current situation and the arrow buttons move by one 50 ms decision.
The clock on the scene interpolates between snapshots.
The private panel holds the observation and request for the active decision.
Use the moment buttons for exact contacts, including fractions of a tick.
The green line shows recorded gaze relative to facing.
A solid dot shows a current observation and a ring shows the direction to a past observed point from the player's current position.
The dial never substitutes a forecast for a sighting.
Public restart information and missing memory have separate labels.
The named challenger stays with the situation and the nearest-opponent button can change as play develops.
Only replay evidence shows the nearest physical distance and the next recorded event.

## Time map

[Every film frame and incident](time-map.json) is linked to the [complete episode summary](episodes.json) by SHA-256.
Indices start at zero.
The comparison dialog numbers the first event as one.
Match times below are seconds and movie times refer to the first frame at or after the incident.

| Movie time | Frames | Match samples | What is shown |
| --- | --- | --- | --- |
| 0.00 to 5.25 | 0 to 104 | 3.1000 to 8.3000 | Watch follows Luis at 1x. |
| 5.25 to 8.25 | 105 to 164 | 8.3500 to 11.3000 | Inspect follows Ciro at 1x. |
| 8.25 to 12.25 | 165 to 244 | 10.3125 to 11.3000 | Close repeats the last second at 0.25x. |

| Event | Match time | Active tick | Movie time | Recorded outcome |
| --- | --- | --- | --- | --- |
| 8 | 4.715341795236879 | 94 | 1.65 | Malik Sarr, Red 11, strikes a pass. |
| 9 | 6.050787483800647 | 121 | 3.00 | Luis Reis, Red 6, receives. |
| 10 | 6.502113350912036 | 130 | 3.45 | Luis touches again while chasing. |
| 11 | 6.708333333333333 | 134 | 3.65 | Luis establishes control. |
| 13 | 8.059231723411676 | 161 | 5.00 | Luis passes. |
| 14 | 8.520129471135226 | 170 | 5.45 | Ciro Luz, Red 9, receives. |
| 15 | 10.691666666666666 | 213 | 7.60 and 9.80 | Dani Sol, Blue 10, strikes on a pass request. |
| 16 | 10.700000000000000 | 214 | 7.60 and 9.80 | Dani touches again on a hold request. |
| 17 | 10.900000000000000 | 218 | 7.80 and 10.60 | Dani establishes control. |

Events 15 and 16 are 8.333 ms apart.
Both share movie frame 152 and slow frame 196.
Inspect **Challenge** and **Next event** separately in the HTML.
The strike falls on an internal 120 Hz boundary, represented as step 5 fraction 0 of decision 213.
The recording cannot disambiguate that from the end of step 4.
The event time and active decision are known.
The earlier support decision at tick 61 is 50 ms before the first film sample.
The [selected readings](continuity.json) include it.

## What changed across inputs

Both versions used the same complete fixture for each row.
The held variation exchanged both teams' plan objects after the [selector and presentation freeze](frozen.sha256).
One subsequent UI addition enabled local event export.
[Before](parity.json) and [after](parity-export.json) have identical case results.
No acceptance seeds were used.

| Seed and variation | Seconds | Samples per version | Events, original to Joint | First changed tick | First different event value | First different identity |
| --- | --- | --- | --- | --- | --- | --- |
| 2201 reference | 20 | 401 | 32 to 30 | 29 | 3 | 20 |
| 83167 reference | 50 | 1001 | 140 to 135 | 28 | 2 | 31 |
| 2202 reversed ends | 20 | 401 | 32 to 48 | 69 | 3 | 7 |
| 9869000 exchanged plans | 20 | 401 | 32 to 36 | 28 | 2 | 19 |

An identity compares kind, team, player, action and restart in sequence.
Times and positions can change earlier.

- At 2201, Blue 10's original pass at 12.982638377540264 reached Blue 5 at 14.174440739418687.
  Joint replaces it with a pass at 13.087621893668468 to Blue 2 at 14.62604378973675.
- At 83167 the original Red 8 interval ended at tick 221 with a touch at 222.
  Joint ends the empty interval at 216 and records Blue 10 striking at 10.903850262852723.
  The original Blue 8 reception at 12.858009371867816 disappears.
  The Blue 2 pass at 43.62121968296113 and Blue 7 reception at 45.52159010015857 also disappear.
  Joint has Blue 3 passing at 44.31206313570909 and Blue 6 receiving at 45.49465574478184.
- Reversed 2202 changes the original Blue 6 pass at 7.112843432048168 to a Blue 6 chase touch at 6.869842822180563 at the first different identity.
  The exchanged plans change a Blue 2 chase touch at 10.573881798910366 to a carry strike at 10.336577705444533.
  Neither the reversed nor the held opening yielded a confirmed lost reception in these 20 seconds.

[episodes.json](episodes.json) contains ordered complete events, original settings, actual requests for receptions and empty swing intervals, contact fractions and digest definitions.
Its SHA-256 is `2d17de2b5ed3da59a79eedde71561e3707b2ab5ade85de50dfc18efbbe8d0688`.
The 2201 Joint event digest is `4698492d8a6164950531c9e400ef1eb15641655647df6c9458d9d418bf4ecff4`.
The web page embeds only the first changed event pair as historical evidence.
It contains no saved whole-game diagnostic stream or scripted player trajectories.

## Checks and retained failures

- **Match evidence.** The independent [original](match-prefix-stock01.json) and [Joint](match-prefix-joint01.json) receipts cover all 4,408 inclusive samples and 485 events from two separate clean source exports.
  Each raw stream matches its observed counterpart.
  [The audit](independent.json) confirms the ordered events, complete frames, sample stream, live paths and coaching digests.
  The lead compared 213 events and 87 live whole-second position rows against the three corresponding Joint full games.
  I also checked both reference prefixes against saved full-game records.
  I did not repeat full games.
- **Source tests.** The [39 scoped Joint and correction tests](joint-tests.log) passed serially, including the [five inspector tests](green-cues.log) first run [before implementing the cue module](red-cues.log).
  The strict [type check](types.sh) passed.
  The [nine original Watch assertions](reference-tests.log) pass on the original code.
  On Joint [seven pass and two fail](legacy-on-joint.log) because Blue 8's old reception and Red 8's old interval are gone.
  Those tests remain unchanged.
  The full project suite and production build belong to the lead.
- **Package.** The [actual inline module](parity-export.json) matches all four Joint streams and 9,160 interpolated or exact poses.
  At 178 impulses the maximum horizontal ball error was 0 m.
  There were 356 checks immediately before and after those contacts.
  A one-microsecond timestamp change was detected in every negative control.
  All 48,488 private cue checks passed, comprising 38,025 fresh sights, 7,106 stale sights, 2,508 public announcements and 849 absent sights.
  Raw sensor counts in episodes.json can include an aged public spot under stale.
  The display rechecks its source tick and labels that spot as public.
- **Framing.** The initial [player-only camera](lens0.jsonl) lost the ball in 503 of 1,391 samples at 840 by 500 across three plays.
  The [final camera test](lens2.json) had zero tested ball, subject or tag bounds failures across 25,461 samples in 63 combinations of situation, view and size.
  The narrowest shots can shrink a player to 11 projected pixels.
  A bounds check does not guarantee visibility through intervening bodies.
- **Rig.** The first [unequal-length comparison](geometry.json) failed once in 99 poses.
  Including tick 400 changed Red 4's left toe by at most 0.1261 mm at the final contact probe.
  The receiver's gaze and boot clearance were unchanged.
  [Matching the recording lengths](geometry-matched.json) gave 99 of 99 identical full skeleton poses in opposite seek directions at each length.
  Across 8,712 checks, achieved gaze reached the animator within 1.78e-15 radians of the interpolated reading.
  The inspector still uses the discrete decision.
  At the opening's 19 exact impulses, the closest displayed boot gap ranged from 0.3065 mm of overlap to 3.1996 mm of separation in the measured view.
  During the two empty intervals the minimum separations were 0.2748 m for Red 11 and 0.2191 m for Blue 10 across 72 samples.
- **Ground and motion.** Across the film times the [headless rig measurement](continuity.json) checked 980 boot surfaces for the two players in each shot.
  No sampled boot was over 5 mm below ground or over 5 mm into the ball.
  Maximum lower-limb segment length change was below 6.2e-9 m.
  The largest toe step was 0.5291 m over 50 ms at 3.40 s, and 0.1230 m over 12.5 ms at 10.7125 s in the slow repeat.
  These are samples and do not establish continuous ground contact or natural motion.
- **Hardware.** A [single guarded Chrome run](browser1.json) opened the exact offline file with 22 skinned bodies, 484 bones and one ball on Apple M4 Pro Metal.
  All 30 exported browser events and fixture settings matched Node.
  At 17 direct inspections and 245 filmed states the largest player position error was 0 m, the largest ball position error was 1.05e-17 m or less and the largest quaternion component error was below 1.67e-16.
  The run exercised normal and quarter-speed play, exact seeks, both roles, the changed play, the miss, public restart and the narrow layout.
  There were no external page requests or reported browser errors.
- **Film.** Hardware VideoToolbox produced 245 H.264 frames at 1200 by 750 and 20 fps with no audio or software fallback.
  [Independent hardware decode](decoded.json) verified 245 presentation times and 1,330 timeline cells with no wrong cues or repeated adjacent field grids.
  [Visual inspection and code review](REVIEW.md) are separate from the automated checks.
  Five browser pictures and nine decoded frames were inspected individually.

## Source, scope and reproduction

The assigned worktree was `$EXPERIMENT_CHECKOUT` on `t3/football-19-follow-one-player-in-the`.
HEAD remains `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The [initial checks](initial.log) verified the Watch SHA-256 and the approved manifest SHA-256 before applying the four disjoint inputs once each.
[Input hashes](inputs.json) and [every changed path](changed-paths.txt) identify the exact origins.
The [scope receipt](scope.json) includes every resulting file digest.
The four runtime changes are limited to shared physics motion, small-match turf, the 11v11 support line and the private rolling forecast.
The other approved files are tests, research tools and the existing Watch integration.
The incremental work adds only 25 files under `research/phase1/candidate`.
It changes no game, controller, contact presentation or standard project entry point.
No relay or two-foot research code is included.

Choose one patch route.

| Source state | Patch | Bytes | SHA-256 |
| --- | --- | --- | --- |
| Clean fa0d8af | [Complete patch](candidate.patch) | 260588 | `2229b05eca02ff3f4fadda3f88d706d28cdd19dec66a41ce63cac52c6974b224` |
| Watch plus turf, line and roll already applied | [Increment](candidate-after-joint.patch) | 126138 | `d785535bc3f2fac200b034d5a9af7203f395f3fce1db29a18a6fd88530bf052a` |

The complete patch starts with the exact bytes of all four approved inputs in order.
Watch already includes integration.
Never stack the complete patch with any input or with the increment.
Neither patch contains captures, private paths or generated evidence.
The [export check](export.log) strictly applied and reversed both routes in a private index and object store.
Every materialized path matched source.
Both routes yielded Git tree `e512e3b397bc5f1c1ee56f41ac8f65bfc87c25de`.
The recovered lab modules in a temporary path containing spaces rebuilt the identical HTML using this checkout's verified runtime, assets and existing dependencies.
A [second generation](regeneration.log) reproduced both patches and the episode summary byte for byte.

See [the exact build and verification commands](scripts/README.md), [all new source files](scripts/) and [tool versions and asset hashes](versions.json).
The matching [offline receipt check](receipt-check.mjs) uses only Node built-ins and the local evidence files.
It reads neither a browser nor a checkout.
For a fresh rebuild from the repository root with the chosen patch applied and the approved wrapper set, run the commands below with a new OUT directory.

```bash
L=research/phase1/candidate
export L
LAB_DEPS=1 bash "$RUN" rebuild bash "$L/rebuild.sh" "$OUT" "$EVIDENCE/episodes.json"
LAB_DEPS=1 bash "$RUN" parity node --single-threaded "$L/verify.mjs" "$OUT/Player Lab.html" "$OUT/episodes.json"
LAB_DEPS=1 bash "$RUN" tests node --single-threaded --test --test-concurrency=1 "$L/cues.test.ts" tests/turf.test.ts tests/eleven-shape.test.ts tests/full-player.test.ts
LAB_DEPS=1 bash "$RUN" types bash "$EVIDENCE/types.sh"
bash "$RUN" receipts node --single-threaded "$EVIDENCE/receipt-check.mjs"
```

The supplied [low-priority wrapper](run.sh) belongs to the shared overnight folder and uses its parent slot.py.
On another host use the equivalent local wrapper with installed dependencies.
The portable evidence and HTML contain no dependency on that folder.
With the reviewed base still at HEAD and a separate fresh output path, omitting the episodes argument regenerates both reference and Joint short prefixes.
No new browser run is authorized by these instructions.

## Resources and decision

The [protocol](protocol.md) preceded the initial trial.
[Eleven feedback rounds](feedback.json) retain the challenges and negative results.
The [shared limiter log](cpu.jsonl) records each admitted job under a 40 second process lifetime.
[Budget](budget.json) accounts for possible missing grandchild CPU by charging at least admitted wall time plus the wrapper reserve for each job.
A queued wait is outside admitted compute.
The start was 11:17:32 UTC on 22 December 2026 with a 111 minute wall limit and a 155 CPU second allowance.
The one assigned hardware run used a 32 second guard, 9.6408 measured CPU seconds and 16.6646 admitted wall seconds.
The sampled peak process memory was 1,394 MiB.
An early process query used incompatible lsof flags and was corrected before launch.
A shell status variable caused the outer post-run command to fail after successful capture.
The separate [immediate cleanup check](cleanup1.log) confirmed the existing browser PID was unchanged and no new browser, encoder, temporary link or partial movie remained.
The browser slot was released at 05:37:07 Central.
There was no second launch.
[Final scope](final-scope.log) and the [read-only coordination check](coord-final.log) confirm the worktree boundary and coordination revision.
There were no commits, installs, new worktrees, user browser interactions, shared changes or remote writes.
The previous package and pre-existing untracked work were preserved.
[SHA-256 checksums](SHA256SUMS) cover the deliverables and evidence.

The next decision is whether the two situations read clearly enough to retain this inspector.
Use the exact trigger, next touch and control on the same clock, then judge the movement in context.
Keep the original available for comparison.
Any claim of improved football needs its own independent evidence.
