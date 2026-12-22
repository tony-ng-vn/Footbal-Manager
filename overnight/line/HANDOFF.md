# Project 39. Keep a compressed support run on its intended line

I recommend the [two-file patch](decision.patch) for independent full-match review as an isolated candidate.
On 16 short openings across four held-out seeds it removed 562 false support requests and kept all 257 genuine checks on identical private inputs.
Changing just one request moved a runner by more than 1 cm on the next tick in 124 of the 562 cases.
There was no unexplained change on those paired inputs.
A later [challenge with a deeper role](NEGATIVE.md) found a separate existing arithmetic error in both versions, including on an unchanged squad plan.
The candidate leaves that path alone.
No adoption or claim about scores follows from this study.

## Use the evidence

The worktree is $EXPERIMENT_CHECKOUT.
Its branch is t3/football-39-stop-a-rounding-error-moving at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The original checkout, dependencies, index, unrelated work and remote branches were left alone.
The candidate remains an uncommitted local experiment.
The remote coordination branch was checked read-only for tactics and still pointed to 38e33b92d94c68ce96c3c90715a6892daf056bcf at packaging.

Use one of the two patches on that commit.
Do not stack them or reapply them to this already edited worktree.

| Artifact | Contents | SHA-256 |
| --- | --- | --- |
| [decision.patch](decision.patch) | src/eleven/decisions.ts and tests/eleven-shape.test.ts | ac517a55298f2e349cb491c49bf0329b46951c9bda506cb8288c413906913c87 |
| [full.patch](full.patch) | The same two files and all 13 files under research/phase1/line | f55b564fb37b95b1bc7f9764aa6bdb39fe69845ced359dc62b975680eb1a82a5 |

Both patches passed a forward dry run against the clean index with whitespace errors enabled and a reverse dry run against the working files.
The [packaging check](trials/package.log) lists all paths.
The [freeze notice](FROZEN.md) and [source hashes](freeze.sha256) predate the held-out runs.
The controller, regression and eight measurement scripts were frozen on 2026-12-22 at 10:44:13 UTC.
The summary, replay wrapper, study notes and negative-depth supplement were packaged separately from those frozen inputs.

Run the following once for the complete local replay.

```sh
bash $PHASE1/line/replay.sh
```

The wrapper uses this checkout, the existing installation and the shared low-priority slot next to this handoff directory.
It creates a fresh replay directory here, checks all five live groups and their perturbation evidence, and stops on any mismatch or admission failure.
The supplement is compared separately.
Use --quick for the scoped compiler, serial tests, geometry, edge and history probes only.
A checkout with the full patch on the same HEAD can be selected with LINE_ROOT and existing modules with LINE_NODE_MODULES.
Node 26.15.0 and TypeScript 5.9.3 were used.
The [study guide]($EXPERIMENT_CHECKOUT/research/phase1/line/README.md) gives the derivation and the [dispatcher]($EXPERIMENT_CHECKOUT/research/phase1/line/replay.sh) gives each exact command.

## What changed

The switch was in a request made by a player using the defenders he could see.
The safety margin is one metre behind that private line.
At exact equality the role keeps its usual 2 m lane tolerance during live play.
A strict overshoot selects the existing 0.6 m check.
An active passing offer can supersede either request.

Let L be the private line, b the ball slide plus the coach's shift, a the duty adjustment, H the half-length, d the blended depth and f the greatest blended depth.
Write R = L - 1 - b.
For d > 0 the adjusted position before offers is b + a + min(d H, d max(0, R) / f).
A compressed leader with d = f, nonnegative space and no adjustment therefore meets the margin exactly.
Constructing a rounded world position and comparing it to the margin can lose that identity.
For R <= 0 or d = 0 the strict test is a > R.
Otherwise the test requires both a + d H > R and a f > (f - d) R.
Negative room can be a genuine excess.
Negative depth is a different case with no compression and retains the existing comparison.

The patch compares the available space and the slide before reconstructing the comparison from rounded coordinates.
It applies the metre where translation is exact and accepts a strict order when the duty adjustment cannot reverse the conclusion.
Ambiguous cases resolve the sign with integer representations of finite binary64 inputs in units of 2^-1074.
This includes the denominator and individual depths of an inverted player's supporting backs.
The blended depth, line reading, weight and release are inputs to this stage.
The original placement calculation, including the pre-offer cap, remains in use.
No epsilon, pitch quantization, player rule or delay was added.
Movement, sensing, passing, the referee, legal offside, public interfaces and runtime dependencies are unchanged.

[Goldberg on cancellation](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html) motivated looking before the final subtraction.
[CGAL on geometric decisions](https://doc.cgal.org/latest/Kernel_23/index.html) motivated comparing the defining inputs directly.
[Shewchuk on adaptive precision](https://www.cs.cmu.edu/~quake/robust.html) motivated using exact signs only when the quick comparison was inconclusive.
[Ogita, Rump and Oishi on accurate sums and products](https://www.tuhh.de/ti3/paper/rump/OgRuOi05.pdf) informed a rejected partial compensation approach.

The cost is additional comparison code and occasional BigInt work.
The exact fallback was needed on 0 of 11453 public original supports, 0 of 30559 held-out original supports and 0 of 30465 supports on independently corrected held-out histories.
The high-line control needed it on 163 of 3671 original supports.
Browser performance and the full season cost are unmeasured.

## Reproduction and failed alternatives

The [prospective gate](PROTOCOL.md) and [live counting plan](LIVE-PLAN.md) distinguish a branch, an effective request and an achieved movement.
The [feedback array](feedback.json) covers baseline, multiple failed corrections, falsifications, freeze, repeat and the later separate test.
The raw trial files named there are in [trials](trials/).
Earlier candidate patches there are superseded.

- The first selected test line of 12 m stayed green.
  A scan identified 7 m and the [public test then failed](trials/red-2.log) on the untouched game.
- A simple bound fixed the reported jump but lost 38 genuine checks on the first grid.
  Recovering only one product or difference still failed on fractional shifts and tiny adjustments, introducing 92 errors on the expanded grid.
- Averaging three backs at depth 0.05 before subtracting the same slot created a fictitious advance.
  Reordering the placement itself also changed a wide target and a live offer offset by one representable step.
  Both approaches were rejected.
- A seven-line option matched all six public openings.
  It left 516 false checks and 2208 misses on the stress grids.
  With a 0.4 m coaching shift and an 8 m line it moved a 5 m target to 6.4 m after a -41 nm change.
  The [fractional regression failed](trials/lean2-red.log) on that version.

The [independent Python fractions](frozen/fractions.json) evaluated the original expression with division on 30718 selected inputs.
There were 17686 below, 1266 equal, 10646 above and 1120 absent.
The original disagreed 3092 times, including 884 false checks and 2208 misses.
The candidate disagreed zero times on this original grid.
The grid included only limited negative depths and cannot establish correctness for that unchanged branch.
The [supplement](NEGATIVE.md) demonstrates why that distinction matters.

## The football effect

The [public edge](frozen/edge.json) reproduces 83167 at tick 29, away-7, on a freely moving pass at 14.9481 m/s with the nearest boot 1.1180 m away.
A transverse change of +41 nm changed the rounded residual from -3.552713678800501e-15 m to +3.552713678800501e-15 m.
The private line was 27.815386260656265 m in both cases.
Both mathematical positions were exactly one metre behind it.
The target separation fell from 1.4000000000021855 m to 7.909433040999243e-12 m.
Changing only this player's request in the perturbed world moved the next centre by just 4.792438312788094e-10 m.

The [ordinary unperturbed opening](frozen/live-public.json) also shows cases with meaningful physical consequences.
For away-7 at tick 200 of 83167, the player began at 2.09752 m/s.
After six normal 120 Hz steps the original request yielded 2.54752 m/s and the corrected request yielded 1.64753 m/s.
The centres were 0.026249638 m apart and the velocity vectors differed by 0.899991335 m/s.
At tick 42 the same player's target moved 1.4 m and the next centre was identical.

For each false request the simulator resumed the same physical state and legs for 50 ms.
The original interval had to match the next physical frame and events exactly.
The other copy changed only the chosen player's request.
The largest centre difference per opening was also replayed from kickoff with a single changed request.
Instrumented trajectories were compared against the ordinary engine per sample.

## Frequency in short live play

The public development openings were 83167 and 2201 through 2205.
Their original histories had 11453 live supports, 367 false checks, 119 masked by offers and 248 effective false requests.
Of these, 236 moved the target by over 1 cm, 44 moved the next position by over 1 cm and 41 moved it by exactly zero.
All 90 genuine checks survived the paired comparison.
The first differences from kickoff were at ticks 28, 29, 70, 28, 53 and 32 respectively with identical earlier samples and the same physical state.

The assigned 9891000 through 9891999 range was checked for conflicting reservations before use.
Development used 9891000 through 9891003.
Only after freeze did I run 9891900 through 9891903.
Each start was observed for the first 12 seconds, excluding restarts and the terminal frame.
The four configurations reuse each seed and repeated decisions are correlated.
The table uses identical original private histories for both decisions.

| Configuration | Supports | False checks | False requests after offers | Genuine checks kept | Next centre changed over 1 cm |
| --- | ---: | ---: | ---: | ---: | ---: |
| Reference | 7678 | 193 | 135 | 59 | 31 |
| Reversed directions | 7638 | 196 | 135 | 50 | 31 |
| Swapped plans | 7590 | 223 | 165 | 104 | 31 |
| Changed peripheral view | 7653 | 180 | 127 | 44 | 31 |
| Total | 30559 | 792 | 562 | 257 | 124 |

Away-7's peripheral parameter changed from 0.05 to -0.12.
This changed the original opening digest on three of the four held-out seeds.
Of 29288 known lines, 3329 were compressed equal fronts.
There were 1049 original checks including 257 genuine ones and 792 false ones.
Active offers masked 230 false checks, leaving 562 effective requests, or 1.84 percent of live supports.
The corrected choice removed all 562 and preserved all 257, with no missed real check or unexplained paired change.
There were 297 false requests in the positive direction and 265 in the negative direction.

The 410 observed spells comprised 295 of 50 ms, 90 of 100 ms, 15 of 150 ms, eight of 200 ms and two of 250 ms.
Four reached the observation boundary and may have lasted longer.
Of the 562 decisions, 553 targets changed by over 1 cm and nine were unchanged.
The next centre changed by over 1 mm in 247 cases, by over 1 cm in 124, and by exactly zero in 62.
Velocity vectors differed by over 0.01 m/s in 287 cases.
The largest next-position gap was 0.026249519 m for home-7 at tick 214 of 9891900 with swapped plans.
No paired one-tick ball or event changes were observed.
On separate corrected trajectories the opportunities changed to 30465 supports, zero false and 262 genuine checks.
The [aggregate](summary.json) and [first](frozen/live-heldA.json) and [second](frozen/live-heldB.json) batches keep these denominators separate.

## Challenges and limits

The [history probe](frozen/history.json) covered seven cases with five variations each.
In 2201 at tick 124 away-9 retained a genuine check with negative room, a line of 3.3351490184498545 m and a decaying 0.2189856605922543 m offset.
In 83167 an active offer masked a false check on away-11 at tick 116 and an earlier offset was still decaying at tick 103.
The matched held-out controls included 1271 absent lines, 684 wider uncompressed slots and 1698 inverted roles.
All 3716 offside-disabled supports had identical playback on both versions.
In the [15 m coaching shift control](frozen/live-control.json) all 1803 genuine checks on the original history were kept.

In both directions the private line persisted through 12 missing samples and disappeared on the thirteenth.
An 82 nm line change within compression moved the target about 82 nm and a 5 m retreat moved it 5 m.
When the line actually crossed the shifted origin by 41 nm on either side, the target still jumped 1.399999918 m.
That is the existing strict tactical threshold.
Changing equality or smoothing a true crossing would be a separate tactical decision.

For the perturbations both policies used the same original history until the freely moving pass.
Starting each policy at kickoff already changed the world before the intervention on 83167 and 2203.
The [long public probe](frozen/nudge-long.json) looked through 240 more ticks.
All 18 original trials first separated by over 1 cm at this false check, as did all 24 when adding the other sign of 10 micrometres.
The patch removed this cause in all 24.
Other differences still crossed 1 cm later in five of the 18 and eight of the 24.
Five involved a pass, chase, cover or press.
The other three were support decisions with neither run checking.
At tick 218 in 83167 one variant chose pass versus chase.
These later outcomes cannot be attributed to a single earlier request.

In the held-out perturbations, both signs of 41 nm and 10 micrometres produced 32 rounding-first separations in 64 trials over 0.6 seconds and no other first gaps above 1 cm.
The correction left zero gaps above 1 cm, with a largest gap of 7.873 mm.
Both signs of 1 mm and 0.5 m still produced separations above 1 cm in all 64 larger trials.
Every launch was observed.
The [first](frozen/nudge-heldA.json) and [second](frozen/nudge-heldB.json) files preserve other actions and failures.

## Checks and next decision

The [serial tests](frozen/test-results.txt) passed 82 of 82 with zero skips across shape, outlets, coaching, restarts, feedback, keeper, offside, small-team and eleven.
Strict no-emit TypeScript passed on the touched source and test with their imports.
The eight original replay groups reproduced all 16 frozen JSON results byte for byte and all normalized test names and statuses.
I ran the ninth group separately on the [repeated results](replay.qaRBVU/) after the additional challenge.
It reproduced the aggregate and both negative-depth files.
Test durations are excluded from equality.
The [manifest](checksums.sha256) covers both patches and the retained reference outputs.

Work started at 10:13:07 UTC on 2026-12-22.
Measurements including failed attempts, packaging and the repeat used about 160 CPU seconds in the shared slot.
The longest measured in-slot batch took 7.47 seconds of wall time.
The [resource receipt](resources.txt) distinguishes measured work from queue and wrapper time.
No rendering, new installations, full suite, full matches, commits, pushes or publication were performed here.

Use the two-file patch alone for the lead's independent suite and full matches.
Check the first changed request on identical histories, parity with neutral rules and real checks under changed plans before considering integration.
Keep the [negative-depth discrepancy](NEGATIVE.md) separate and measure how often that boundary occurs naturally.
