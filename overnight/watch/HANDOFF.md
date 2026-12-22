# Player Lab for local review

[Watch the 12.25-second baseline](<Player Lab - Baseline.mp4>) or [open the interactive file](<Player Lab.html>).
The video and page are labelled Baseline fa0d8af.
The HTML opens directly from disk with no server or internet connection.
It includes the actual skinned match view and the complete motion asset used by that view.
It computes the opening locally.
There are no prerecorded player paths or substituted outcomes in the page.

## What to watch

Press Play to follow the run into the first reception.
Seed 2201 opens on Away 6 at 6.0508 s with Home 10 closing.
Away 6 strikes at 8.0592 s and Away 9 touches at 8.5201 s.
Select Lost after touch to follow Away 9.
Home 10 strikes at 10.6917 s, touches again at 10.7000 s and records control at 10.9000 s.
The first strike and recorded control are separate events.
The ball has left Away 9, who is chasing on an old sighting.
The [touch](baseline-touch.jpg) and [control](baseline-control.jpg) stills are from the new hardware run.

The first 8.25 seconds of film show the run and contest at normal speed.
The final four seconds show the last second of match time in Close-up at 0.25x.
The camera follows the real pass to the second player.
The first normal frame is at 3.1000 s and the last is at 11.3000 s.
The close-up returns to 10.3125 s.
Use the HTML moment buttons for exact event times between movie frames.
The -1 and +1 buttons move by one 50 ms decision.

Select a No contact entry for a swing that ended without an impulse during its request.
On seed 83167, Away 8 had a 2.7 m/s request and no impulse on ticks 214-221, then a touch at tick 222.
The browser also exercised Away 11 on seed 2201.
On 2202, Home 10 records control after an opponent touches first.
A rival touch alone is insufficient to claim a turnover.

## Integration decision

Keep this as a baseline inspection tool.
The next decision is whether to run the same checks against the reviewed combined candidate.
Use the same seed, player, direction and kickoff, then inspect the first changed tick and actual events in each recording.
Preserve a changed or missing reception.
Do not insist on the old outcome or treat these development clips as evidence of a gameplay gain.

The [complete patch](watch.patch) contains all 11 starting files with the route refinements and six new packaging, testing and documentation files.
Apply it alone to fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Do not stack it with integration.patch.
It adds only player.html and research/phase1/{integration,watch}.
The 17 files are uncommitted in the assigned checkout.
There are no edits to tracked source, gameplay, application defaults, release files, shared dependencies or other checkouts.
No remote writes, PR, publication or additional sessions occurred.

- The [starting receipt](initial.log) records the verified base and the strict check before the original 11-file patch was applied once.
- [Audit](audit.json) lists six revised starting files, five unchanged files, six additions and SHA-256 digests.
  The approved input SHA-256 was 20e69997fc50662bfe4107b62d772082adeae7b41fe414fa8c177c5e1a981f85.
  The complete output patch is 100386 bytes with SHA-256 652e701f2a6922cc0457d1ac800e6b11d3c6c68b14c58df4de38a34cb802d4b2.
- [Export](export.log) and [regeneration](reproduction.log) match byte for byte.
  A disposable Git index at the reviewed base passed the strict forward check and the worktree passed the reverse check.
  All 17 additions were independently materialized in a temporary path containing spaces and compared to source.
  Reusing the same checkout's unchanged inputs, the additions rebuilt the identical 972565-byte HTML.
- [Scope](final-scope.log) records the checkout on t3/football-14-watch-a-complete-reception.
  The last read-only remote coordination SHA was 38e33b92d94c68ce96c3c90715a6892daf056bcf.
  There were no unanswered watch or broadcast orders.

## Evidence and limits

[Protocol](protocol.md) and [seven feedback rounds](feedback.json) include failed checks and the decisions they changed.
The first raw Vite build emitted external JS and CSS and left the motion fetch unresolved.
The packager now embeds those inputs including all 138884 bytes of actions.bin, with the original decoder and rig.
It writes a new file, leaving the standard build alone.
The label and initial seed are build inputs.
A different seed can be loaded with the page controls.

- All [nine scoped tests](tests.log) and [scoped types](types.log) passed on Node 24.13.0.
  The initial camera regression failed at 10.9 s.
  Framing the closest contest moved projected torso separation from 8 to 39 px at 820 x 400.
  The display now distinguishes a future hit within the decision, a real contact, a subsequent action and recorded control.
- [Source versus inline module](parity.json) matched four complete openings and 6612 sampled poses including 112 contacts in both seek directions.
  The inputs were 2201, 83167, 2202 and reversed 2201.
  The two original opening hashes were captured before edits.
  [Independent verification](events.json) matched the prior receipt byte for byte, including three 15 s hashes, five anchors and 174 seeks with zero horizontal error at the 87 contacts.
  A 1 cm perturbation to the saved comparison row flagged tick 122 alone.
- [Chrome evidence](browser6.json) covers one file URL opened offline in a new private context with one tab and no server.
  Metal was confirmed before rendering and again on the pitch WebGL 2 context.
  The scene contained 22 skinned players and one ball.
  Initial readiness took 2248 ms.
  The saved player's 400 rows matched the source and normal and quarter rates passed real animation clock checks.
  The prior route's touch position, rotation, speed behavior and control agree with the new view.
  The capture clock advances in 50 ms presentation steps.
  Node separately reads the same engine for selection and comparison and supplies no outcomes to the page.
  All 245 sampled scene ball positions agreed within 7e-18 m.
- [Movie audit](movie-check.json) required hardware H.264 decoding and confirmed all 245 presentation times at 20 fps.
  The 1200 x 750, scale 1 film used h264_videotoolbox with software encoding forbidden and no audio.
  Five decoded samples were visually reviewed.
  No temporary frame folder, partial movie, helper server or browser process remains.
- The lab holds 400 samples through 19.95 s, with interpolated poses and timed ball impacts.
  The movie cannot show every 120 Hz substep.
  The receiver camera sometimes puts an approaching pass outside the frame, especially on narrow displays.
  Use Follow ball or the overview for the approach.
  The 390 x 844 check found no horizontal overflow, but the full inspector requires scrolling.
  The lab's 3 m active-decision pressure tag differs from the [independent selector](../receipts/sequence-selection.md) at the next sample.
  Away 6 meets the stricter closing definition.
  Away 9 falls in its middle group.
  Only desktop Chrome on this Mac was exercised on hardware.
  No full suite, acceptance seeds, combined candidate, live match or release was tested.

## Reproduce from the assigned worktree

The path below already contains the final additions.
The helper applies the shared slot, process wrapper, 60 s limit, single-threaded numeric settings and project time ledger.
WATCH_MODULES temporarily links the existing read-only installation only if no install exists in the checkout.
The helper removes only its own link on exit.
Run the commands one at a time and stop if admission is denied.

```bash
cd $EXPERIMENT_CHECKOUT
D=$PHASE1
W="$D/watch"
export WATCH_RUN="$W/run.sh"
export WATCH_MODULES="$HOME/Desktop/Footbal-Manager/node_modules"
lab=research/phase1/watch
bash "$WATCH_RUN" export bash "$W/export.sh" check
bash "$WATCH_RUN" tests node --test --test-concurrency=1 research/phase1/integration/lab.test.ts
bash "$WATCH_RUN" types node node_modules/typescript/bin/tsc --noEmit --target es2023 --module esnext --moduleResolution bundler --strict --erasableSyntaxOnly --allowImportingTsExtensions --skipLibCheck --types node,vite/client research/phase1/integration/*.ts src/body/meshopt.d.ts
bash "$WATCH_RUN" verify node "$lab/verify.mjs" "$W/Player Lab.html"
bash "$WATCH_RUN" events node "$D/integration/portable/verify.mjs"
```

### Future builds

On a clean, authorized base, check and apply watch.patch once instead of the starting patch.
Run the following from the checkout containing the reviewed candidate and the lab.
Change the descriptive label and output name for each new build.
The same command with label "Baseline fa0d8af" and seed 2201 produced the delivered file.
The generated page works without any of these tools installed on the viewer's machine.

```bash
bash "$WATCH_RUN" package node "$lab/pack.mjs" "$W/candidate.html" "Candidate review" 2201
bash "$WATCH_RUN" verify node "$lab/verify.mjs" "$W/candidate.html"
```

Use Compare before and after in the baseline to save a player JSON, then load it on the matching candidate player.
A new combined build should agree with its own bundled recording even when the two builds disagree on play.
The independent reference hashes above are baseline-only.

For a future authorized hardware check, use the first line below plus either the smoke command or the combined smoke and film command.
Use new output paths each time.
The installed Chrome, Playwright and VideoToolbox checks must all pass.
No browser retry is pending for this delivery.
Leave the older integration/browser.mjs software driver unused on this Mac.

```bash
export GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
bash "$WATCH_RUN" smoke node "$lab/smoke.mjs" "$W/candidate.html"
LAB_PREVIEW="$W/candidate" LAB_VIDEO="$W/candidate.mp4" LAB_CPU_SECONDS=40 \
  bash "$WATCH_RUN" film node "$lab/smoke.mjs" "$W/candidate.html" > "$W/candidate-browser.json"
```

### Time and ownership

The local watch assignment started on 2026-12-22 at 05:55:02 UTC.
The build, recording, hardware decode and final source checks were complete by 06:16:56 UTC, under 22 minutes.
The [admitted-command ledger](cpu.jsonl) measured about 35 CPU seconds before final documentation checks.
It excludes wrapper startup, file reading and editing and can undercount short-lived descendants.
The [browser run](browser6.log) took 17.579 wall seconds and 10.420 measured CPU seconds, with peak sampled process RSS 1176 MiB and peak one-minute load 2.80 on 12 cores.
The only existing Chrome process was left untouched.
One authorized browser attempt was used.
The unused follow-up was not needed.
