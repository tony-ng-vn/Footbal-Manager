# Can blue reach the pass first?

[Open Play the duel](<Play the duel.html>) from disk.
Only that 964,581-byte file is needed to play.
It opens paused at red's interception.
Choose **Replay** to see the run from the beginning.
Select **Try a half-cycle shift**, then **Run duel**.

**Blue reaches the same pass when red starts on the other half of the stride.**
Red waits for a supporting step, then decides it is too late to swing.
Blue's 241 poses stay identical.
In the original, red intercepts 86.309 ms before blue would have arrived.
This is a two-player experiment with straight runs and an independent ball.
A first touch cannot establish possession.

[Original interception](evidence/browser/Opening.jpg) | [Changed decision](evidence/browser/Comparison.jpg) | [Boot markers](evidence/browser/Inspection.jpg) | [Early stop](evidence/browser/Boundary.jpg) | [Narrow layout](evidence/browser/Narrow.jpg)

## Change one condition

The two numeric inputs change red's initial pitch position and gait.
The distance range is -30 to +65 cm in 1 mm increments.
The stride range is -50 to +50 percent of a cycle in 0.1 percentage point increments.
The original always uses the selected pass and leg with red active at zero offset.
Switching blue's foot mirrors both runners.
The settings show a preview until you run them.
Read the line below the pitch for the settings that actually produced the displayed action.
Inputs lock during play and a new release always starts at zero.

Use **Original** and **Your run** at the same clock time up to the shorter run's limit.
**Reset** returns to the current original.
**Restore run** brings back the last submitted comparison.
**Repeat duel** computes the inputs again.
Reloading starts over.
Use the exact moment buttons or **Inspect the run** for fractional contacts, closest approaches and the decisions leading to them.
The arrows step by 1/120 s and the timeline supports scrubbing.
The playback speed affects presentation only.

Start each example from the original settings, with blue on the right.

| Try this | Observable result |
| --- | --- |
| Shoulder race, 9868503 | Red's left toe strikes at 0.691476104 s and blue misses by 720.939 mm at the closest marker. |
| Move red +3.7 cm | Red strikes at 0.688816373 s, 2.660 ms earlier, with the same time on the opposite foot in the mirrored test. |
| Shift red's stride +50% | Blue strikes at 0.777785084 s and red stays 109.674 mm clear. |
| Keep stride | Blue strikes at 0.777785084 s and red's ordinary step deflects the ball 25.405 ms later. |
| Through the gap, 9882001 | Neither runner swings and blue's closest marker stays 15.713 mm clear. |
| Two swings, 9882003 | Both launch at 0.20 s, blue reaches the ball at 0.735549748 s and red's closest marker misses by 664.077 mm. |
| Split second, 9868816 | A new crossing follows red's touch within one step and the viewer stops without declaring a result. |

On 9868503, try -15 cm for a possible body conflict or +17.3% stride for a ball and limb warning.
These outcomes are retained in [the evidence](evidence/proof.json).
The four openings illustrate mechanisms and failures.
They cannot estimate how often a footballer wins a duel.

## What can be trusted

Each release uses the archived generator, private observations and decisions at 20 Hz, both pairs of moving boots and the original 120 Hz ball step.
There is no post-release steering, second solver or table of plays.
The two pressure cameras open at release with 100 ms transport delay on 9868503.
All selectable openings enable sensing from zero.
The existing directional field and occlusion tests still decide what each runner sees.
No fixed late-camera return demonstration was used.
The spectator view never changes a runner's sight.

At +3.7 cm, red's first altered local sight arrives at 0.10 s.
Red still launches at 0.15 s and blue at 0.20 s.
The shared ball first differs at sample 83 and blue first receives an altered sight at 0.80 s.
The early red strike makes blue miss without changing blue's motion.
Changing only the stride by half a cycle instead makes red wait at 0.15, 0.20 and 0.25 s, then decline at 0.30 s.
In seven paired controls, removing each opponent preserved all 1,236 pre-contact actor and ball samples, the delivered sightings and the first player's impulse.

On 9868816, step 86 splits at fraction 0.089825496, or 0.717415212 s.
The outgoing path enters blue's toe about 50.926 microseconds later at 0.717466138 s.
The finer observation places the entry at 0.717466226 s.
The earlier warning wins.
The following raw impulse at 0.725 s starts about 29.28 mm inside and receives no credit.
The last displayed instant is the first strike.
The guard retains the previous complete sample or a later confirmed fractional contact before the earliest fault.
A following endpoint can bracket interpolation to a valid touch but is never playable beyond the limit.
Missing evidence rejects a release and preserves the previous pair.

The solver uses 55 mm toe and heel spheres.
At the original strike the visible shoe is still 11.345 mm clear.
At blue's first touch in the shifted run the drawn boot intrudes 6.003 mm.
The original support shoe's tracked low vertex moves 0.110 mm across contact and 32.909 mm over the recorded plant.
That measure uses the smallest horizontal bounding-box diagonal among vertices that remain within 3 mm of ground.
It cannot prove force, grip or balance.
The surface is never moved to hide a gap or slip.
The yellow trail projects the recent path onto the pitch and ball panel rotation is estimated from spin.

## Verification

- [The browser receipt](evidence/browser/browser.json) covers 20 displayed snapshots across 16 settings in one offline Chrome 159 session on Apple M4 Pro Metal.
  All 20 physics digests matched Node exactly, including the arbitrary +37 mm shift and its mirror.
  Three accompanying shoe digests differed by at most 1.14e-13 in their recorded units.
  All 1,848 posed landmarks matched within 5e-13 mm across 12 views.
  Ball and root differences were zero.
- The file took 734 ms from navigation to ready in this sample.
  Seventeen releases took 4.2 to 33.5 ms to calculate, with a median of 24.6 ms.
  The 200 ms idle sample had zero additional draws.
  The short test measured 1x and 0.1x playback, pause, replay, a real slider drag, typed distance, single steps, seek, restore, comparison and the early limit.
  The warning and controls with no WebGL were exercised in a [Node event harness](evidence/idle-final.txt).
  Only hardware rendering was tested in Chrome.
- At 1200 by 750 the pitch and launch control fit and the explanatory text can extend four pixels below the fold.
  At 390 by 844 the setup moves below the result and requires scrolling.
  Neither layout had horizontal overflow.
  [The camera checks](evidence/geometry-final.json) sampled 5,750 views across five aspect ratios.
  At tested moments all 21 ball probes cleared the normal view.
  The high angle had as few as 13 clear probes on the no-touch opening.
  These samples cannot guarantee continuous visibility at every setting.
- [The guide check](evidence/browser/guide.json) used the same disposable browser after closing the lab.
  All three original films changed source, sought before play, advanced, ended and replayed using VideoToolbox.
  The guide and lab hashes were unchanged, the temporary profile was removed and [no capture process remained](evidence/postflight.txt).
- [The main suite](evidence/suite.txt) passed 79 tests and [the additional physics and player checks](evidence/physics.txt) passed 15.
  The [112 input limits and small changes](evidence/edges.json) had 74 complete runs, 32 limb stops and six missed residual stops.
  All 836 cue and endpoint checks and their adjacent frames were in range.
  [The four unseen starts](evidence/holdout.txt) produced 16 exact stock, live and optimized-Node matches across both legs, including four stopped runs.
  The native browser separately exercised the 16 displayed configurations.

See [the compact summary](evidence/summary.json), [chronology guide](evidence/README.md), [initial plan](protocol.md), [ten rounds of feedback](feedback.json) and [failed attempts and corrections](CORRECTIONS.md).

## Reproduce or review

The working directory is `$EXPERIMENT_CHECKOUT`.
The branch remains `t3/football-29-play-the-duel-from-a-new` at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The local source is under `research/phase1/live`.
No commit, install, full match, server, remote write or publication was made.

Use [live.patch](live.patch) alone on the clean reviewed base.
For the optional [live-increment.patch](live-increment.patch), first apply the complete encounter patch and the complete duel patch, excluding only their identical shared seek.mjs in the second patch.
The viewer-only predecessor is insufficient.
The [preparation receipt](preparation.txt) verifies both original hashes, the sole overlap, all 71 predecessor blobs and the reserved seed range.
The complete patch includes the inherited controller change.
The increment contains only 20 new lab files and two compatible research exports.
The CLI's original no-argument inspection function remains available.
[Both routes](patch-audit.json) passed strict forward, reverse and byte checks in a private index and produced tree `4593218332862f6a731171fa4c5ead4844833c76`.
The real index stayed unchanged.

Run the following from the already prepared worktree.
Use the existing approved dependencies and one low-priority slot per command.
The wrapper temporarily links the shared installation if necessary and removes only the link it created.
Use the repository's new live README for the portable Node commands.
Checking the files does not need a second browser.

```bash
P=$PHASE1
L="$P/live"
bash "$L/run.sh" verify python3 -B "$L/check.py"
bash "$L/run.sh" tests bash "$L/tests.sh"
bash "$L/run.sh" physics bash "$L/tests.sh" --physics
bash "$L/run.sh" rebuild bash "$L/reproduce.sh"
bash "$L/run.sh" hashes bash -ec 'cd "$L" && shasum -a 256 -c SHA256SUMS'
```

To build a fresh copy, use an empty output directory.

```bash
OUT=$(mktemp -d)
bash "$L/run.sh" build node --single-threaded research/phase1/live/pack.mjs "$OUT/Play the duel.html"
```

For a clean checkout use `git apply --check --whitespace=error-all "$L/live.patch"` before `git apply --whitespace=error-all "$L/live.patch"`.
The increment route uses `git apply --whitespace=error-all "$P/encounter/encounter.patch"`, then `git apply --whitespace=error-all --exclude=research/phase1/encounter/seek.mjs "$P/duel/duel.patch"`, then `git apply --whitespace=error-all "$L/live-increment.patch"`.
The [file manifest](SHA256SUMS) covers the fixed handoff and evidence.
The accumulating [job ledger](cpu.jsonl) stays separate.

The assigned period began at 09:19:53 UTC on December 22, 2026 with a 125-minute wall limit and 200 CPU seconds.
[The resource receipt](evidence/resources.json) records the cost through packaging.
The shared limiter used one slot, low priority and a 42-second maximum wrapper lifetime per batch.
The sole browser check sampled 4.96 CPU seconds and peak group RSS of 1,141 MiB under the existing 2,304 MiB limit.
Those numbers describe one short run on this Mac.

**Next decision.**
Keep this version as the reference for a separately reviewed fix to same-step contacts.
Start with both 9868816 mirrors, require a fresh crossing after the first impulse, and preserve the unchanged single-touch and miss controls before considering match integration.
