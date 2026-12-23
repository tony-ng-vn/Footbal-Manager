# Animation and weight transfer in the one-boot match

**Keep the revised [local patch](animation.patch) for hardware review.**
Reject the inherited round 8 version as written.
It added one fast sole movement during a support transition.
The revision preserved the measured boot positions while Away 11 settled 22.8 mm lower to receive and brake.
No new visible overlaps or lost low-foot samples appeared in the checks.
The baseline already has 59 overlapping boot samples away from exact impulse times, and some new receptions barely changed.
This is a headless measurement of the actual skinned 11v11 rig.
Perceived motion quality, physical load, anatomical striking side and release readiness remain open.

For the next review, compare the same camera, actor and clock at normal speed and 0.25x.
Start with 83167 Away 11 at 3.133451 s, then Home 2 at 9.350000 s and Away 8 at 11.091667 and 11.100000 s.
Use 2201 Home 10 at 10.683333, 10.691667, 10.700000 and 10.900000 s to check for an apparent early hit or a second swing.
Include 2201 Away 6 at 6.050787 s as a weak case.
Inspect release and pivot motion at the turf as well as the torso.
No browser, GPU, film, exported page or human judgement was used here.

## What to assemble

Use the base `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The assigned worktree is `$EXPERIMENT_CHECKOUT` on `t3/phase-1-animation-and-weight-transfer`.
HEAD stayed at the base.
The work is uncommitted.

1. Apply [animation.patch](animation.patch) once to the base for the match candidate.
   It replaces the old [round 8 patch](../animation.patch).
   The new patch is 66,091 bytes and its SHA-256 is `a59e9fd0ac67a492491bcabdc4b78000654d040aed602ce85481a39788292cc4`.
2. Only for Player Lab, apply the separate [17-file watch patch](../../watch/watch.patch) and then [watch-adapter.patch](watch-adapter.patch).
   The second patch changes only the lab's `research/phase1/integration/screen.ts`.
   Keep the original baseline export as a control.
   A new standalone page would have to be assembled from those sources to show this version.
3. [Export verification](export.log) checked the clean base with a temporary index and the reverse patch in the worktree.
   Rebuilding the touched files from Git reproduced all 14 candidate files byte for byte.
   The two optional patches then applied in order and reproduced the tested lab screen without changing the candidate files.

The four tracked changes are `src/body/animation.ts`, `src/body/contacts.ts` (a type), `src/body/match.ts` and `src/eleven/recording.ts`.
The patch adds `src/body/preparation.ts`, `tests/eleven-preparation.test.ts` and a README plus seven probes in `research/phase1/animation/grounding/`.
The original two edits and test matched [the inherited patch](inherited.patch) byte for byte before this work.
Its SHA-256 is `ac211a59d0092da2e9b89f00b92055ea25141f8e004e2a599f8b31cdfd911734`.
The original handoff, research scripts, patches, unrelated work and separate lab files are intact.
See [initial identity](identity.txt) and [cleanup](watch-clean.log).

## One receiver through the stop

On 83167 the first Away 11 touch occurred at 3.133450842 s, decision 62 plus 4.014101 of the six physical steps.
The displayed left sole was on the ground, the right shoe was 46.117 mm above it and its ball gap was effectively zero in both cases.
The match has one effective boot.
The displayed left and right sides are rig assignments.

| Away 11 at the touch | Stock | Candidate |
| --- | ---: | ---: |
| Hip height in mm | 894.616 | 871.840 |
| Left shin to toe angle in degrees | 101.123 | 95.713 |
| Left knee flexion in degrees | 28.596 | 39.343 |
| Forward torso pitch in degrees | 4.206 | 6.961 |
| Brace input | 0.319358 | 0.803958 |
| Kick weight | 0 | 0 |

Across the pre-touch samples from tick 55 the hips averaged 24.826 mm lower.
The side outline changed by 15.56% of the stock area and the front by 17.84% at the touch.
These are symmetric differences of the complete dressed triangle silhouettes, sampled in horizontal slices 1 cm apart on facing-relative axes.
They quantify geometric change without rating realism or visibility on a particular screen.

The same player's speed fell from 0.39046 m/s at tick 62 to 0.06129 at 63 and zero at 64.
At tick 63 the signed lean input was -3.0933 m/s^2.
The original pose pitched forward 4.009 degrees.
With the new lean and an old packet it pitched 1.705 degrees.
With preparation too, pitch was 6.403 degrees and hips fell from 896.660 to 872.572 mm.
The forward brace more than offset the braking lean at that instant.
Separately, 83167 Home 2 at tick 187 slowed at 9 m/s^2 and pitch fell from 14.226 to 10.394 degrees.
See the [three-way comparison](r4-clock.json) and [paired poses](r4-dev.json).

## Contact and timing

Gaps below are distances from the skinned shoe triangles to the displayed ball surface in mm.
Negative values mean overlap.
Both versions agree at the precision shown.
The [timing table](timing.csv) includes both sides, sole heights, ball coordinates and kick weight.
The [full impact table](impacts.csv) includes both shoes at every strike and touch in the two openings.
Only those recorded impulses establish contact.

| Seed and actor | Seconds | Nearest gap in mm | What happened |
| --- | ---: | ---: | --- |
| 83167 Away 8 | 11.033333 | 186.449 | Control label only |
| 83167 Away 8 | 11.091667 | 5.378 | Tick 221 plus 5/6, no strike |
| 83167 Away 8 | 11.097917 | 1.335 | Last 480 Hz sample before touch |
| 83167 Away 8 | 11.100000 | 0.000081 | Passive touch at decision 222 |
| 2201 Home 10 | 10.666667 | 9.655 | Tick 213 plus 2/6, no impulse |
| 2201 Home 10 | 10.683333 | 0.654 | Already near in both builds |
| 2201 Home 10 | 10.691667 | 0.005913 | Pass strike at tick 213 plus 5/6 |
| 2201 Home 10 | 10.700000 | 0.001016 | Separate passive touch |
| 2201 Home 10 | 10.900000 | 366.186 | Control label and residual kick weight only |

The strike lies on an internal substep boundary.
Two floating-point representations of that time appear in [the raw rows](instants.json).
The table counts the one strike in the log once.
On 2201 the exact Away 6 and Away 9 touches at 6.050787 and 8.520132 s fell between 120 Hz grid samples.
Neither had a sample within 1 mm in the local 0.2 s search on either side.
Their exact mesh gaps were -0.00135 and -0.14660 mm.
A grid-only check would miss both.

The 2.7 m/s requests for 83167 Away 8 on ticks 214 through 221 and 2201 Away 11 on 71 through 74 produced no impulse or Kick during the requests.
Their respective 48 and 24 samples stayed at least 5.378 and 272.569 mm away.
The first reach blend was already 0.999484 near the end because the next touch was approaching.
The [denser tail checks](r3-screen.json) still showed a gap up to the last pre-touch sample.
They resample the display curve and cannot certify every intervening instant.

There is no explicit declined-swing event in this match.
The closest observable control was an aimed live chase with zero requested and achieved swing and no impulse within half a second on either side.
Away 6 met it on 83167 tick 132 and 2201 tick 141.
The nearest gaps during those decisions were 468.610 and 437.432 mm, with zero Kick.
The distant 83167 Home 2 run at tick 56 also had zero Kick and 24.950 m clearance.
A deliberate mental choice cannot be inferred from those traces.

## Four measured challenges

The [protocol](protocol.md) records the selection rules, thresholds and reserved starts.
[Feedback](feedback.json) retains all four decisions including failures.

1. [Inherited close passages](r1.json) passed the narrow contact checks on 893 actor samples in 11 windows.
   A stud still moved 2.269 mm between versions.
2. [Wider check](r2.json) found the failure.
   At 83167 Away 10 tick 276 the largest horizontal difference was 4.580 mm, with height changing from 34.533 to 27.233 mm and support near 0.64.
   The wider 10 mm band gained eight samples and one new step above 10 mm.
   The worst additional overlap was 0.093 mm.
   Equal counts in the 3 mm band concealed the problem.
3. The original extra crouch changed the soft extension limit on a releasing leg.
   The revision computes the achievable endpoint from the original gait height, then bends the same two links from the lower hip to that endpoint.
   There is one reach solve, no stretch and no change to the target, contact rule or ball.
   The [failing test](red.log) then [passed](green.log).
   The [wider repeat](r3-screen.json) passed before the [freeze](freeze.sha256).
4. [Playback](r4-clock.json), [four reserved starts](r4-holdout.json) and a [development repeat](r4-dev.json) used the frozen candidate.
   No source was tuned to those results.
   The explanatory README and precise event printer were packaged afterwards.
   The packaged printer reproduced the original event rows byte for byte.

### Grounding, slips and jumps

The wider comparison covered every player within 1.4 m of the ball at 120 Hz from 0 through 19.95 s on both seeds.
It included 4,363 paired player samples, 8,686 off-impulse boot samples and 68 separately evaluated exact impulses.
It followed the same 56 bottom ring vertices on each boot, seven on each of eight studs.
The lowest skinned shoe vertex determined coverage by absolute height.
The first row also requires the same stock rig support weight of at least 0.99.
A skid flag means a material point moved horizontally over 10 mm between adjacent low samples.
A pivot or roll can also trigger it.

| Ground criterion | Stock low | Revised low | Lost / gained | Stock / revised skid flags | Largest revised step in mm |
| --- | ---: | ---: | ---: | ---: | ---: |
| 3 mm with stock support | 2864 | 2864 | 0 / 0 | 0 / 0 | 2.198 |
| 3 mm | 2876 | 2876 | 0 / 0 | 6 / 6 | 16.112 |
| 10 mm | 3277 | 3277 | 0 / 0 | 111 / 111 | 73.678 |

Every stock-low run kept its original start and denominator when comparing drift.
The maximum added distance from that start was 0.000002447 mm.
The maximum horizontal marker change between versions was 0.000003962 mm.
Absolute motion still matters.
Across the 11 development windows, worst motion from the start of a run was 0.865, 29.644 and 97.175 mm in the three bands respectively, unchanged at that precision.
Neither version penetrated the ground in those selected windows.
See [summary](summary.json) and [timing checks](timing.log).

Both versions have 95 off-impulse boot samples within 1 mm, including the 59 overlaps.
There were zero new near frames, overlaps, ankle order reversals or joint jumps above 100 mm per 1/120 s.
The existing 251 reversed ankle samples and ten large joint steps remain, with worst step 126.196 mm.
The largest absolute gap at an impulse was the same 0.8603 mm penetration on 83167 Home 9 at 8.260541 s.
The other shoe was always over 1 mm away at all 68 impulses.
These counts include consecutive observations of the same passage.
They flag geometry worth inspecting and do not count independent physical errors.

The [sole notes](../../receipts/sole-notes.md) and [force notes](../../receipts/force-notes.md) explain why height and material motion cannot establish ground reaction forces.
[Kovar, Schreiner and Gleicher](https://research.cs.wisc.edu/graphics/Papers/Gleicher/Mocap/cleanup.pdf) motivated tracking separate material points and checking for popping near leg extension.
[SkillCorner's body pose data](https://huggingface.co/datasets/SkillCorner/opendata-bodypose) and the [pose source review](../../receipts/pose-source.md) caution against calibrating absolute ground height from uncertain body-relative observations.
No two-foot study was counted as a match result.

### Independent starts and clock checks

| Seed | Teams and home direction | First receiver | Hip drop in mm | Side outline change |
| --- | --- | --- | ---: | ---: |
| 9856050 | MCI / LIV, +1 | Home 11 | 0.166 | 11.36% |
| 9856051 | MCI / LIV, -1 | Away 11 | 19.913 | 13.07% |
| 9856052 | LIV / MCI, +1 | Home 7 | 18.084 | 12.96% |
| 9856053 | LIV / MCI, -1 | Away 7 | 0.075 | 12.38% |

Each 241-frame start contributed its first teammate receipt and first sustained press.
Across 632 paired samples the 279 low observations at 3 mm and 356 at 10 mm had zero losses and zero gains.
There were no new near frames, overlaps, skids, crossings or large jumps.
Thirteen existing 10 mm skid flags remain.
On 9856052 Home 7 a material point moved 160.753 mm from the start of a wide-band run in both versions.
The largest horizontal difference between any paired sole markers was 0.000001208 mm.
The low-speed brace varies considerably across receipts.
Even the development receipts on 2201 showed only 2.619 and 0.582 mm of hip drop.

Eight passages produced 574 direct times.
All 148 normal, 568 quarter-speed and 574 reverse comparisons matched at common times, for 1,290 comparisons.
The test advanced the actual replay clock by 50 ms per presentation update, crossing the 6 s strip and packet boundaries.
It compared the selected skeleton matrices, sampled frame hash, ball orientation and Kick weight.
All 604 checks of a selected actor against a full 22-player update matched.
Frame data and events also matched with 25- and 200-frame packets.
Among 9,232 projected speed changes above 1 m/s^2, the lean input opposed none and was neutral on 317.
This checks the sign of the input, which is only one contributor to torso pitch.

## Recording and the standalone Player Lab

A positive swing request or a receive, cover or press request sets one bit per actor at 20 Hz.
The response starts in the following interval and combines with the existing brake by taking the maximum.
The lean uses the last achieved change in speed, bounded at 9 m/s^2 and projected along the facing using the completed displacement.
Old packets have no preparation cue.
The shared rig can still change lean on old or other recordings with adjacent speed samples.
The direct intent path remains available.
The worker's existing transfer list is unchanged, so the additional small buffer is cloned.

The [byte checkpoint](r3-byte.patch) and [one-bit candidate](animation.patch) agreed on all 17,600 development predicates.
Their [paired passage reports](equivalence.json) matched at the printed precision except storage.
One 400-frame opening used 1,100 additional bytes instead of 8,800.
At 200 frames per packet, 108,001 frames would take 297,003 bytes instead of 2,376,022 for 22 players, excluding headers.
That is an estimate, with no 90-minute run.
The bit retains only the stance predicate.
The [odd packet test](bit-red.log) failed first and [passed](bit-green.log) after packing, including legacy decoding.

Across six openings, 38,808 actor flags matched the source requests.
The paired raw packet digests and decoded fields, excluding only the extra cue channel, matched for all 1,764 recorded frames and 182 events.
This includes players, effective boots, gaze, clock, score, ball coordinates and turn data.
The unchanged 15 s event hashes are `ef2ff3d261f6ef29cb62967fa8f4334e811a50e4e833872739adabc4bfd3e5a5` for 83167 and `db709a6a2a57575a1ccc55453b94b3f0b841d0579529346af4cd6fe4dcc8a10d` for 2201.
The full packet hashes and raw replay checks are in each opening's report.

**Player Lab needs the optional adapter to show preparation.**
Its opening stores requests separately and passes stripped frames to the cast.
The [lab check](watch.json) ran the original screen with the original and revised rigs, then the adapted screen with the revised rig.
The screen used its real opening, clock, camera, cast and draw path with an inert drawing stage and canvas.
All three kept the same two opening hashes, sampled ball transforms, frame hashes and kick weights.
At the Away 11 touch the first two brace inputs were 0.319358 and the adapted input was 0.803958.
Replacing only tick 62's receive request with a hold changed the adapted brace by zero at 61.5 and 62 and by -0.089265 at 62.5.
The unadapted lab had zero sensitivity.
On 2201 a similar single-request change produced zero response at 121.5 even with the adapter.
The adapter maps the existing requests to preparation flags on new frame objects solely for cast preparation.
It leaves the replay and event list intact.

## Verification and reproduction

The [scoped test run](tests.log) passed 35 tests and the [scoped TypeScript check](types.log) passed including the adapted lab screen.
The five-minute coaching case and archived recording inspection were excluded from that targeted run.
The full suite, full match, build, rendering and hardware review were outside this measurement.
The pre-existing four research scripts were preserved and excluded from the patch.
The probes read the stock recorder, match rig and animator with Git at the pinned base, and use the existing Three package and motion asset.
The stock and revised simulations share the same unchanged simulation sources.

Work began at 09:51:09 UTC on 2026-12-22 and reached delivery checks at 10:20 UTC, within the 65-minute allowance.
The [coordination head](coordination-final.txt) remained at the initially reviewed `38e33b92d94c68ce96c3c90715a6892daf056bcf`.
The [meter](cpu.jsonl) recorded just over 66 CPU seconds in guarded child processes through export and evidence checks, excluding launcher and slot overhead.
The longest measured child took 8.936 s wall time.
The initial probe peaked at 498,040,832 bytes RSS.
Subsequent pose commands used a 180 MiB old-space limit and the TypeScript check used 240 MiB.
Every compute command used the single shared low-priority slot and a 39 s process limit.
No installation, commit, publication, separate session or remote change was made.

Run from the repository root with Node 24.13.0 and the original assets, after applying the candidate once to the base.
The commands below describe the measured runs.
For a future run use a fresh authorized budget and keep the original evidence.
The [runner](run.sh) uses the shared limiter and [meter](meter.py), which counts prior usage in this directory.
Use a fresh sibling of this evidence folder under the same animation directory for authorized reruns.
Copy the runner, meter, setup, cleanup, encoding, type-check scripts and adapter there, then set G to that new directory.
Keep the optional lab setup path and checksums with that run for safe cleanup.

```bash
D=$PHASE1
G="${G:?Set G to the copied scripts directory under $D/animation}"
R=research/phase1/animation/grounding
run_grounding_probe() {
  local label="$1"
  shift
  bash "$G/run.sh" "$label" node --single-threaded --max-old-space-size=180 --max-semi-space-size=4 "$@"
}
run_grounding_probe passages "$R/passages.mjs"
run_grounding_probe screen "$R/screen.mjs"
run_grounding_probe clock "$R/playback.mjs"
run_grounding_probe validation "$R/passages.mjs" 9856050 9856051 9856052 9856053
run_grounding_probe instants "$R/instants.mjs"
run_grounding_probe encoding --input-type=module < "$G/encoding.mjs"
run_grounding_probe scoped-tests --test --test-concurrency=1 --test-isolation=none \
  --test-skip-pattern='a coach adjustment on the whistle|all retained research poses' \
  tests/eleven-preparation.test.ts tests/eleven-recording.test.ts tests/body.test.ts tests/match-view.test.ts
```

For the optional check start with the match candidate alone and a fresh copy of the evidence scripts and adapter under the animation directory.
The [setup](watch-source.sh) materializes the 17 lab files under an ignored temporary path, links the project source and retains both screens.
The [cleanup](watch-clean.sh) verifies identities before reversing just those scratch additions.
The recorded path from the completed run has been removed.

```bash
bash "$G/run.sh" watch-setup bash "$G/watch-source.sh" > "$G/watch-setup.txt"
run_grounding_probe watch "$R/lab.mjs" "$(cat "$G/watch-path.txt")"
bash "$G/run.sh" typecheck bash "$G/types.sh"
bash "$G/run.sh" remove-scratch bash "$G/watch-clean.sh"
```

The [export script](export.sh) enumerates every intended path.
[Summary generation](summary.py), [encoding comparison](equivalence.py) and [timing generation](timing.py) read the saved reports without running a match.
See [checksums](SHA256SUMS) for the frozen evidence and delivery files.
