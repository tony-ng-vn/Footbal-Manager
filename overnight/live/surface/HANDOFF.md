# Who touches the ball first?

Open [Inspect the pass.html](Inspect%20the%20pass.html) directly from disk.
It opens paused with two footballers and one free ball.
You can move red before the release and see which moving surface actually arrives.
A first touch ends the measurement.
The experiment cannot yet tell us who controls the ball or where it goes after contact.

## Try this first

1. Keep Between the boots, 9868800 Right.
   Click Old marker, Closest gap and First touch in that order.
   Blue's old toe marker fires with 9.53 mm of air.
   Even at its closest, blue's right boot is 5.94 mm clear.
   Red's left boot gets there first, 49.49 ms after the marker.
2. Enter 37.10 for Red's stride, keep the starting position at 0 cm and select Run this change.
   Red now declines the swing and the ball gets through both players.
   Original and Your run switch between the two measurements.
3. Choose Race to the pass, 9868503 Right.
   Enter the same 37.10 percent change and run it.
   Now blue gets there first.
   Compare a half stride on 9868503 is a shortcut to another reversal.
   Try Red keeps an ordinary stride to remove the swing request while keeping both moving shoes in the test.

The slider and number fields set red's opening phase within half a cycle and position within 30 cm.
The increments are 0.01 percentage point and 0.01 cm.
Changing the pass loads its starting settings into the preview.
Blue's side reflects the two approaches.
Blue attempts a scheduled swing on Between the boots and reads the pass on Race to the pass.
Red makes an independent choice unless ordinary stride is selected.

An edit pauses playback and leaves the last measurement on the pitch.
On screen lists the actual inputs.
Reset restores the original for the measured pair and preserves the last comparison.
Repeat this run calculates again.
Switching pass or side and running replaces the pair.
A stale callback, failed calculation or abandoned edit cannot change a completed pair.

Play starts near the action and Replay starts at release.
Use the timeline, arrows, frame buttons or 0.1x speed.
The exact bookmarks can fall between frames.
Boot view follows the ball and reads the selected real shoe gap.
Other side changes the line of sight and Both players restores context.
Expand Inspect the approach and the supporting foot for what the players saw and how much the other sole moved.

[Opening](evidence/browser2/Opening.jpg) / [Old marker](evidence/browser2/Marker.jpg) / [Surface](evidence/browser2/Touch.jpg) / [Comparison](evidence/browser2/Comparison.jpg) / [Miss](evidence/browser2/Miss.jpg) / [Narrow view](evidence/browser2/Narrow%20gap.jpg)

## What changed physically

The old contact test used 55 mm spheres around toe and heel markers.
Those spheres can reach outside a shoe, overlap the ball too late or miss the actual edge.
This page measures the moving triangles of the same high-detail player visible on the pitch.
No foot is aimed back at an event and no ball is moved to make a kick look right.
A changed stride can change which action a player chooses even with the same local sighting.
The ball starts from the same independent release in each paired comparison.

With the 37.10 percent change, red starts in a different pose and receives the same sightings through the original decision.
On 9868800, red originally asked to swing at 200 ms and now declines at 450 ms.
On 9868503, that changes from a request at 150 ms to a decline at 300 ms.
Blue keeps the same pose sequence within each pair on both sides.
On the right-side opening miss, the two smallest gaps are 5.94 mm for blue and 61.27 mm for red.
With the separate position and stride edit below, red first sees something different at 100 ms and makes a different decision at 200 ms.
The [15 paired records](evidence/comparisons.json) give the times and distinguish a change in sighting from a change in decision.

| Right-side start | Measured first event |
| --- | --- |
| 9868800, scheduled blue swing | Blue's marker fires at 0.743799354 s. Red's left boot arrives at 0.793293292 s. |
| 9868800, red +4.37 cm and -18.73 percent stride | Red's left boot arrives at 0.845195021 s. Blue's minimum gap stays 5.94 mm. |
| 9868503, both read the pass | Red's left boot arrives at 0.692673396 s. The old marker has 11.34 mm of air. |
| 9868503, half stride or ordinary stride | Blue's right boot arrives at 0.777089288 s. At the later marker time a free ball would already overlap the boot by 6.00 mm. |
| 9868815, narrow lane | Both miss during two seconds. The nearest gap is 6.449 mm on the right and 6.468 mm on the left. |
| 9868824, inside edge | Blue arrives at 0.845240096 s. The old markers miss this touch. |
| 9881512, high delivery | Blue's body near the right shin comes first at 0.544553694 s. A later boot is excluded. |
| 9881572, before the bounce | The foot meets the airborne ball at step 75.042041, before the free path's bounce at 75.050207. |
| 9881544, change of speed | Speed estimates differ by about 2.09 m/s near step 103. Both sides stay undecided. |

See [the measured chronology](evidence/chronology.csv), [body-first example](evidence/browser2/Body.jpg), [speed limit](evidence/browser2/Limit.jpg) and [record key](evidence/README.md).
A positive gap is daylight between the ball and the skin.
The comparisons after the first surface describe a hypothetical uninterrupted release and cannot be played.

## How far to trust it

The player code runs in the local page whenever the release changes.
It uses the existing movement generators, private 20 Hz observers, 120 Hz steps, dry windless ball integration, near rig and frozen [shoe method](../../shoe/METHOD.md).
The page embeds the motion and source, with no trajectories or answers to look up.
Seven menu starts use the original encounter draws and four contain opening parameters recovered from the shoe experiment.
The comparison reuses the existing packer, replay clock, stage, uniforms and pose placement.
Both near players use the witness's Sweep geometry, with 1,856 faces per shoe and 22,124 other faces per player.

The free path is integrated from the starting ball before any previous impulse.
A fractional time calls the same integrator, including the interval around a bounce.
The centre adds one 110 mm radius to the recorded bottom clearance.
Before an uncommitted player can see again, the previous six steps have to pass both surface searches and the earlier conflict screens.
Each observer stops at commitment.
The reader refuses a trace with any observation or decision at or after the measured end.
A pose after that end may be used to bracket interpolation or check the sign of a gap.
It cannot become a later observation, seek target or second touch.

The full near rig runs at two temporal resolutions for every release.
The finer search removes the root shortcut, uses four divisions, doubles the curvature allowance and permits depth 23.
At a confirmed entry a direct face must change from outside to inside with less than 0.002 mm residual and the other five surfaces clear.
The two boot measurements must agree on identity, within 0.1 microsecond of time, 0.01 degree of normal and 0.05 m/s of both material and closing speed.
The original inward strike check operates on a private copy.
No inferred outgoing velocity enters the page's play.
Player conflicts, a tied or unconfirmed entry, a missing sign, an open decision across a crossing, or a search limit stop the usable prefix.
A failure to complete a new measurement keeps the previous pair.
The three-second cutoff is checked between stages and cannot interrupt a single synchronous scan.

The closest-gap check uses a 90 mm search band on clear passes and 30 mm for the other runner before a first boot.
Outside that band it reports a bound.
The visible panel mesh and spin are illustrative.
The numerical ball is spherical.
The camera has no role in contact.

On the opening pass, 14 vertices of red's other sole stayed within 3 mm of the ground at each sample over 218.29 ms.
Even the least mobile by this measure covered a 25.74 mm diagonal across its horizontal range.
This samples the same material from the start of the shared plant through fractional entry.
The slow graze has the other sole about 144 mm above ground.
Neither a plant label nor a near-ground point proves grip or weight transfer.
No movement was hidden or corrected.
See [the direct geometry checks](evidence/display.json), [sole observations](../../receipts/sole-notes.md) and [stance work](../../skinned/stance/HANDOFF.md).
The stance change was deliberately left out to keep the witness geometry comparable.

For 9868816 on both sides, red arrives near step 86.052878, before the old marker at 86.089826 and the missed residual around 86.095937.
Play ends at that first actual surface.
The later stock blue event gets no credit.
The [separate response experiment](../../contact/HANDOFF.md) used moving spheres and found a 14.02 mm second-boot gap in this case.
It cannot establish a physical exit from these triangles.
No new response solver or match change is included.

## Checks and failures

The [protocol](protocol.md) came before the new measurements.
The [feedback log](feedback.json) includes the initial failure, comparison studies, camera changes, two hardware checks, holdout, edge cases and packaging corrections.
All 34 serial [regression tests](evidence/controls.txt) passed, including the original live and shoe experiments.

- [The input audit](evidence/cohorts.json) reads 856 archived rows.
  The original 256 include 218 arrivals and 38 clear cases.
  The primary 300 include 160 arrivals, 102 clear cases and 38 unsupported rows.
  Those 38 consist of 28 earlier body entries, seven limb warnings, two root conflicts and one velocity disagreement.
  The [shoe reserve](../../shoe/RESERVE.md) has a separate 300 rows.
  These are deliberately chosen studies with repeated starts and mixed one-player and two-player tests.
- [The 19 fresh tests](evidence/fresh.json) and [21 single-runner transfers](evidence/transfer.json) reran the excluded cases and two difficult deliveries.
  All matched the full-surface witness.
  Removing earlier-body ordering fails.
  The boot-only candidate would have credited 15 later boots after a different body surface, six in duels and nine in transfers.
  The shared screen suppressed all 28 body-first cases.
  See the [original failure record](../../shoe/FAILURES.md).
- The [development proof](evidence/proof2.json.gz) covers 21 controls.
  The stock movement, observation prefixes and decisions agree with the new source.
  The incoming surface measurement also agrees after reversing actor order and removing a total of 2,579 old ball-tail samples.
  The exact module extracted from the file reproduced all source hashes.
  The [reserved changes](evidence/held.json.gz) removed a further 1,816 old samples and reproduced 10 boot entries and two clean passes.
  The [freeze](freeze.json) preceded the 12 changes to red on both legs of two starts.
  The changes were -0.123456 or +0.371 cycle, or separately +19.3 mm.
  The first is a code-only precision check.
  The other two can be typed in the page.
- All [22 position endpoints](evidence/bounds.json) agreed between source and the final page module.
  Ten were boot entries, four clean, two body first and six undecided.
  Four of the undecided rows met the limb guard and two retained the velocity problem.
  Seeking past the endpoint failed on every input.
  The conservative bounds, finite subdivisions and empirical curvature allowance give no guarantee for every motion.
- [The independent audit](audit.py) checks the raw clocks, centres, gap signs, approach, other surfaces, support span and browser differences.
  The [results](evidence/stats.json) and the [pair audit](compare.py) require no simulation imports.
  The [full display check](evidence/display.txt) independently placed the original rig and scanned all 25,836 faces per player across 26 settings, including a return seek.
  These checks reuse project geometry and motion, so they cannot validate the actor against a real athlete.

## What the browser demonstrated

Two short, serial, admitted checks used the installed Chrome in disposable profiles on Apple M4 Pro Metal.
Each opened the page from disk offline.
The [second hardware report](evidence/browser2/browser.json) includes 20 reads of 15 settings.
It exercised dragging, typed +4.37 cm and -18.73 percent, comparison, repeat, reset, fractional seek, replay, pause, stepping, 0.1x play, camera changes, reduced motion and the no-WebGL message.
The 37.10 percent example was a later Node check of the embedded module.
It was kept out of browser testing before the freeze.

The [first hardware check](evidence/browser1.txt) failed a strict numerical comparison on 9868824.
We kept the failure and saved the [raw readings](evidence/browser2/readings.json.gz) on the second check.
Fifteen of twenty records were byte-identical to Node and 19 passed the original numerical cutoff of 1e-7.
The one remaining exception was a derived angle near zero, reported as 0 degrees in Chrome and 8.54e-7 degrees in Node.
The largest normal component difference was 6.78e-15.
The independent cross-product and dot-product calculation gave angles below 1.18e-12 degrees on both.
All 20 passed the physical checks with the original 0.01 degree tolerance.
The first entry stayed the same.

Across 18 sampled poses and 2,110 vertices the maximum world coordinate difference was below 8.89e-13 mm.
The ball centre difference was below 4.45e-13 mm.
These compare two computations on the same asset.
They do not quantify real-world accuracy or what a pixel can resolve.

The [camera pilot](evidence/views.json) left only 12 of 21 ball probes clear on a mirrored half stride.
Checking the perimeter when choosing an angle raised that case to 21.
Across [600 wide projections at five aspect ratios](evidence/rim.json), the 38 sampled cues had 21 clear probes in the wide view and at least 20 in the selected close view.
All 18 positive-gap midpoints were visible.
On the left ordinary stride one rim probe was hidden.
The left slow graze still hides the exact point from the selected angle.
The close view can crop a player and the page warns about an obstructed angle.
Continuous visibility between bookmarks is unverified.

The desktop test was 1200 by 750 and the [narrow test](evidence/browser2/Narrow.jpg) was 390 by 844.
Both fit horizontally.
On a narrow screen the setup requires vertical scrolling.
The second file was ready in 383 ms.
Its sampled calculations took 34.9 to 137.1 ms with a median of 77 ms, including repeated readings.
These are short local samples.
The 160 ms paused check saw zero new draws.
Reduced motion opens paused at 0.1x and tab hiding stops playback.
The renderer caps pixel count and refuses unavailable, unidentifiable or known software graphics.
A forced null context left the local measurements available.
No software renderer was launched.

The second run lasted about 4.7 seconds and the browser guard measured 5.3 CPU seconds and a peak of 1,052 MiB.
Both profiles were removed, the original Chrome main process remained open and the exclusive slot was released.
No browser remains attached to the experiment.
The [original guide test](../evidence/browser/guide.json) belongs to the earlier live cycle.

After the last browser run I added the 195-byte CMU credit and resale notice inside the existing closed Credits area.
The [packaging record](packaging.json) and [credit check](credit.py) prove removing those bytes reproduces the tested HTML and template.
The script and stylesheet hashes are unchanged.
The final credit text has not been opened in Chrome.
The single 959,026-byte final file includes the existing Three.js and meshoptimizer notices and uses the project's original motion.
No new model or external media is needed.

## Source and reproduction

The isolated checkout is $EXPERIMENT_CHECKOUT.
HEAD remains fa0d8af952a83b95c6d4e3617247448be6d6aa90.
This is a local experiment.
No new session, installation, publication, full match or change to the original checkout was made.

Use [surface.patch](surface.patch) once on the reviewed clean base.
It contains the 145 source and test files, including the inherited controller edit.
Its SHA-256 is 75e9fc7495da1421d9baa86a75d5c098ad07f71a436f6348c990548bdedcb2c4.
Alternatively, stack [live.patch](../live.patch), [shoe-increment.patch](../../shoe/shoe-increment.patch) and [surface-increment.patch](surface-increment.patch) in that order.
The last patch adds just 24 files under research/phase1/surface.
The [input hashes](evidence/prerequisite.txt) and [patch audit](patch-audit.json) record both routes.
A private Git index and temporary object directory verified every blob, strict whitespace, identical final tree and reversal to the base.
The first checker counted two lines of embedded source as patch headers.
The [corrected check](evidence/package-check.txt) matches each full Git header to its expected path.
The previously exported draw function accounts for the sole difference against the separate shoe source list.
The [archive check](evidence/verify.txt) verified all 105 live, 256 shoe and 104 duel files listed in their original manifests.

Start from the project root with the existing dependencies.
Node 26.15.0 was used here.
The [local wrapper](run.sh) uses the one low-priority slot under [the updated limits](../../LOW-LOAD.md).
The supplied checkout is already prepared.
Only a clean copy of the reviewed base needs the apply commands.

~~~sh
P=$PHASE1
S="$P/live/surface"
W=research/phase1/surface
bash "$S/run.sh" check-patch git apply --check --whitespace=error-all "$S/surface.patch"
bash "$S/run.sh" apply-patch git apply --whitespace=error-all "$S/surface.patch"
~~~

Run each job separately after admission.
The packer refuses to replace an existing file.
The ordinary proof needs the source and project dependencies alone.
The optional challenge commands also use the archived shoe evidence in this folder tree.

~~~sh
P=$PHASE1
S="$P/live/surface"
W=research/phase1/surface
OUT=$(mktemp -d)
bash "$S/run.sh" tests node --single-threaded --test --test-concurrency=1 research/phase1/{live,shoe,surface}/*.test.mjs
bash "$S/run.sh" build node --single-threaded "$W/pack.mjs" "$OUT/Inspect the pass.html"
bash "$S/run.sh" proof node --single-threaded "$W/proof.mjs" "$OUT/Inspect the pass.html" "$OUT/source"
bash "$S/run.sh" reserved node --single-threaded "$W/proof.mjs" "$OUT/Inspect the pass.html" "$OUT/reserved" held
bash "$S/run.sh" endpoints node --single-threaded "$W/bounds.mjs" "$OUT/Inspect the pass.html" "$OUT/bounds.json"
bash "$S/run.sh" display node --single-threaded "$W/witness.mjs" "$OUT/display.json"
bash "$S/run.sh" view node --single-threaded "$W/view-check.mjs" "$OUT/view.json"
bash "$S/run.sh" duels node --single-threaded "$W/challenge.mjs" "$P" fresh "$OUT/fresh.json"
bash "$S/run.sh" transfers node --single-threaded "$W/challenge.mjs" "$P" transfer "$OUT/transfer.json"
bash "$S/run.sh" numbers python3 -B "$S/audit.py"
bash "$S/run.sh" pairs python3 -B "$S/compare.py"
bash "$S/run.sh" receipts python3 -B "$S/seal.py" --check
~~~

No browser is required for these commands.
Hardware tests each require their own explicit admission.
The [original live page](../Play%20the%20duel.html) and [its handoff](../HANDOFF.md) remain separate.

The [resource receipt](evidence/account.json) records the guarded costs through proof and wall time from 11:30:32 UTC on December 22, 2026.
The limit was 165 CPU seconds and 38 seconds per job including admission.
The [fixed ledger](evidence/charged-through-proof.jsonl) stops before sealing.
The accumulating [job log](cpu.jsonl) stays outside [the fixed hashes](SHA256SUMS).
Three long shared-queue waits left too little time to start an optional rebuild.
The [first](evidence/rebuild.txt), [second](evidence/rebuild-dev.txt) and [third](evidence/reproduce.txt) attempts did no payload work.
The [admitted rebuild](evidence/byte-rebuild.txt) then reproduced the final credited page byte for byte in a job lasting 7.10 seconds.
All 21 [final module comparisons](evidence/final.json.gz) reproduced the tested results against source, stock, truncated ball history and reversed player order.
The final HTML SHA-256 is 6fcbdc3a980cbf427786cdddd2c59fa5990a7053e03675d478d655be8a6c4e71.

## Next decision

Keep the first-surface inspection separate from match play.
Before displaying an exit, test whether the ball actually separates from that moving triangle and the ground, then search the residual interval again on both 9868816 sides.
Require the earlier body veto, clean miss, speed uncertainty and unchanged single entries to survive that change.
