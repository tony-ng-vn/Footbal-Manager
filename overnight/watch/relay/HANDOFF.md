# First time

[Watch the 22.6-second film](<First time.mp4>) or [open the interactive replay](<First time.html>) directly from disk.
Both use the original skinned 11 against 11 Player Lab and two frozen match comparisons.
**Keep ordinary reception.**
The trial produced nine strict redirects on 218 open deliveries, but added 11 immediate losses and avoided only two.

In the HTML, choose Red 3 or Blue 6 and switch versions at any instant.
The version switch pauses on the same match time.
Use the event strip for a precise contact, the speed menu for slow motion and -1 or +1 for a 50 ms step.
Trace separates the request, the player's estimated sighting, the effective boot and the next event.
Watch both plays the film sequence with the same clocks.
Click the field or press Escape to leave the sequence.

## The two deliveries

**Red 3, seed 9880600.**
Red 8 passes at 12.059257777 s.
Ordinary Red 3 receives at 13.208041968 s and carries at 13.797555623 s.
The trial chooses Red 5 at 12.45 s, requests power at 12.90 s and redirects at 13.232107139 s.
The incoming ball was moving at 6.87 m/s and turned 124.03 degrees.
Red 5 receives 13.91 m away at 14.312839088 s, controls at 14.558333333 s and passes at 14.605545521 s.

**Blue 6, seed 9880604.**
Blue 7 passes at 4.004531840 s.
Ordinary Blue 6 receives at 5.349947956 s, controls at 6.391666667 s and passes at 6.497022659 s.
In the trial, Blue 6 chooses Blue 5 at 4.60 s, requests power at 5.10 s and withdraws at 5.20 s.
Blue 6 misses that delivery.
Red 8 reaches it at 5.781007859 s, controls at 6.091666667 s and carries at 6.664650281 s.
Blue 6 touches the ball later at 6.733905332 s in the ensuing contest.
That later touch remains in the footage and trace.

## Match clocks and decoded samples

Samples start at zero.
The [full clock map](decoded-map.json) gives the first visible sample at or after each event.
Film time equals sample number divided by 20.
Within a clip, match time equals its first match second plus the sample offset times the rate divided by 20.
Both normal versions cover the identical interval within each pair.
Slow segments revisit the trial without aligning its contact artificially to the ordinary one.

| Scene | Decoded samples, inclusive | Film start in seconds | Match seconds, first to last sample | Rate |
| --- | --- | --- | --- | --- |
| Red 3 ordinary | 0-78 | 0.00 | 11.9000-15.8000 | 1x |
| Red 3 trial | 79-157 | 3.95 | 11.9000-15.8000 | 1x |
| Red 3 redirect | 158-209 | 7.90 | 12.7500-13.3875 | 0.25x |
| Blue 6 ordinary | 210-290 | 10.50 | 3.8500-7.8500 | 1x |
| Blue 6 trial | 291-371 | 14.55 | 3.8500-7.8500 | 1x |
| Blue 6 withdrawal | 372-451 | 18.60 | 4.9500-5.9375 | 0.25x |

The four stills are actual hardware-decoded film samples.
[128](sample-128.jpg) shows Red 5 at 14.3500 s.
[197](sample-197.jpg) shows Red 3 at 13.2375 s, just after the strike.
[240](sample-240.jpg) shows ordinary Blue 6 at 5.3500 s.
[439](sample-439.jpg) shows Red 8 reaching the missed pass at 5.7875 s.
Use the page for the exact fractional events between samples.

## Evidence and limits

The [independent recount](tally.json) reads the four frozen validation and confirmation panels, skips 50 restarts and compares paired rows.
It checks the archived command, first-time and direction fields against the physical thresholds and matches the selected seeds, choice ticks and prefix hashes.
The [separate receipt](../../receipts/relay-check.json) also reproduced without rewriting it.
The trial changed 78 choices, including 52 positive swing requests.
The 140 unchanged cases remain in the denominator.
Nine deliveries met the strict first-time direction and destination tests.
Eight showed retention and a subsequent deliberate action by the same team.
Seven of those actions came from the intended player.
In the ninth case the follow-up was unresolved.
Named first receptions fell from 131 to 121.
Immediate losses rose from 62 to 71.
With the same seven-second window from release, losses rose from 68 to 79.
These are related openings, with repeated opponents and deliveries from the same seeds.
The footage shows the first strict gain and the first new loss in the stock confirmation panel.
The four-panel count uses archived outcomes.
Only the two selected comparisons were reconstructed for the film.

The [frozen writer and sources](../../redirect/TRACES.md) round the visible pose columns and omit some observers and ball rotation.
The [recovery check](recover.log) therefore reran those witnesses from kickoff in a disposable archive of the base, using the original research writer and public observation and turn callbacks.
It reproduced every uncompressed byte of the two paired tapes.
The original and experimental branches share observations and poses through ticks 249 and 92 respectively.
Only the request changes at that decision.
The separate uninstrumented Player Lab opening matched each complete ordinary record, including all 22 players, decisions, gaze, boots, contacts, frame impacts and turns.
The [private sighting note](../../receipts/mixed-notes.md) is why Trace treats a sighted speed as an estimate.

The [rig checks](surfaces.json) cover 2,608 sampled poses and 34 contacts.
All 73 checks of 484 joint matrices matched exactly.
The ordinary comparison uses the unmodified Player Lab opening.
The trial comparison reverses the sample order and changes the camera.
A changed boot position of 1 mm was rejected.
At the recorded events the nearest displayed shoe surface gap rounded to 0-4 mm.
Across 95 samples of the initial Blue 6 miss, the nearest sampled gap was 385 mm and both kick and contact weights stayed zero.
Physics records one effective front boot.
The renderer estimates which leg reaches the ball.
Neither the fit nor the video identifies an anatomical striking foot.

The [original receiver camera](receiver-alone.log) lost the ball in 773 of 1,740 samples.
The [revised camera](lens3.json) kept the receiver, ball and tagged runner in bounds in 4,936 samples across two angles, four sampling rates and three sizes.
The shot starts identically and follows the observed outcome after the decision.
In-bounds geometry cannot rule out short visual occlusions.
On a small screen distant bodies can occupy only 19 pixels.
The high camera remains an inspection option.

The [offline run](browser1.json) used one private Apple Metal Chrome context, device scale 1 and one 1200 by 750 page.
The built-in motion bytes and four full tracks required no external requests or server.
All 480 scene checks passed, including all 452 movie frames.
Body root position error was zero and ball position error was below 0.000001 m.
The [hardware decoder](decoded1.json) verified every presentation time, 2,605 visible event cells and zero adjacent repeats on a sampled pitch grid.
The film is silent H.264 at 20 fps, streamed directly to VideoToolbox with software fallback disabled.
Only this desktop Chrome setup was exercised on hardware.
The browser closed and the coordinator received the slot back at 05:06 Central.
No second launch, shared browser, helper server, frame directory, installation, push or publication was needed.

## Reproduce

The isolated checkout is `$EXPERIMENT_CHECKOUT`.
The reviewed head is `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The [full source patch](relay.patch) contains the unchanged 17-file watch patch and all 17 additions under `research/phase1/relay`.
Use the [increment](relay-after-watch.patch) alone if the original watch code is already applied.
The assigned checkout already contains both.
All changes are research-only.
No game source, dependencies or previous evidence changed.

The [export proof](export.log) checked strict forward and reverse application and all 34 source files.
It rebuilt the page and clock map from the patched base, then independently regenerated the same replay bytes and rig measurements.
The [scoped checks](checks.log) passed strict TypeScript, module syntax, all nine original Player Lab tests, the receipt, the projection repeat and prior watch checksums.
See the [protocol](protocol.md), [13 feedback rounds](feedback.json), [consistency report](consistency.json), [resource ledger](cpu.jsonl) and [exact external input hashes and versions](inputs.json).
The work began at 04:40 Central.
The scoped checks, export, hardware run and decode consumed about 42 measured CPU seconds in total.
The longest admitted job ran for 25.851 s under the 40 s wrapper.
All admitted commands used the shared low-priority slot.

The lightweight rebuild needs the [frozen replay](replay.json.gz), the reviewed checkout with either application path and existing project dependencies.
The [run wrapper](run.sh) temporarily links the existing read-only dependencies and removes its own link on exit.
Use unused destinations and run the commands serially.
The first two commands after setup rebuild and check the page.
The last one checks both patches and optionally repeats the pinned two-witness recovery.

```bash
cd $EXPERIMENT_CHECKOUT
R=$PHASE1/watch/relay
L=research/phase1/relay
bash "$R/run.sh" rebuild node "$L/pack.mjs" "$R/replay.json.gz" "$R/Rebuilt.html"
bash "$R/run.sh" verify node "$L/check.mjs" "$R/Rebuilt.html" > "$R/Rebuilt-map.json"
bash "$R/run.sh" reproduce bash "$R/export.sh" repeat
```

The source README in the patch gives the independent recovery, rig, browser and hardware decode commands.
Reconstruction additionally needs the original pinned redirect patch, index, two compressed witnesses and four panel files listed in [inputs.json](inputs.json).
The [capture driver](<$EXPERIMENT_CHECKOUT/research/phase1/relay/capture.mjs>) checks the actual time, scene, roots and ball against the supplied data.
Future candidates need fresh verified recordings, checksums and outcome labels before using the same procedure.
A further browser run requires a new assignment.

## SHA-256

| Artifact | SHA-256 |
| --- | --- |
| Film | `4af5d94d013da8507c7b195bdd4c2beb30203c31651f166fa064a2c2aeb2ac2d` |
| Offline page | `d2d7a6b8307856da7e4053284d42fbf7b5982fb012b4594dfa2a089d0fe14819` |
| Full patch | `6ff592e76293e5f39c0f7603f1adc8ad109f36ec00e0a6e7aab98da9c7c6858a` |
| Increment | `f0208e25a0195fe25271236fa34d6583b12f63362c7e92f0015a40d8c72837f2` |

The [checksum manifest](SHA256SUMS) also covers the four decoded stills, data and evidence files.
The next football test should preserve the normal receiving route while the player considers a sideways first-time option and count every withdrawn request.
Keep this trial out of the game.
