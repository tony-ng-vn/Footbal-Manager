# Away 6 missed the original ball by 404 mm

**Unassisted gait did not explain the first reception.**
With the original pass and roots fixed, Away 6's nearest fitted marker was the right toe, 404.209 mm clear at 6.050787320338174 s.
It was also the closest this runner came during the incoming flight.
No toe or heel on any of the 22 players arrived earlier.
Even allowing every constant initial phase on either tested clock left at least 56 mm of clearance for Away 6 with the measured lateral gait.
This rules out a phase correction alone for this fitted motion.
A different commanded step or a later opportunity remains open.

The stock game is unchanged.
**Keep the pass as an imposed input and stop exactly at the original hit.**
For the separate follow-up, use the [boundary instructions](BOUNDARY.md) to test whether an opportunity opens in the remaining 49.213 ms before the next decision.
That interval was deliberately left unplayed.

## Follow the original match

The [portable receipt](receipt-2201.json.gz) covers the first 11 s of seed 2201.
The [chronological witness](witness.json) includes the original 11 impulses, commands, observations, exact incident and outgoing balls, effective boot, opponent, both fitted legs and all four physical markers.
The [inspection coordinates](inspection.csv) cover each approaching pair on the original 120 Hz grid.
The [position checks](inspection-check.json) include the same defender throughout the lead-in.

| Stock time in s | What the original game recorded | What the fitted motion establishes |
| ---: | --- | --- |
| 1.389881 | Away 9 strikes the kickoff. | No earlier gait entry. Away 9 is 139.268 mm clear. A gait-only game would already differ here. |
| 3.950000 | Away 11 chooses the lead point while chasing. Away 6 is supporting. | This is the decision at tick 79, before the pass request is powered. |
| 4.715342 | Away 11 strikes to Away 6. | Start from the actual outgoing ball. The passer's gait-only right toe is 396.666 mm clear. |
| 4.750000 | Away 6 changes from support to receive on a fresh observation. | Preserve the pass, run and closing Home 10. |
| 5.400000 | A fresh private estimate gives 0.536 s to arrival. | The separate action gate predicts no acceptable support and declines. |
| 6.050787 | Away 6 has a passive touch from a receive request with zero swing. | First unsupported event on this cut. Right toe is 404.209 mm clear. There is no hit time to subtract. |
| 6.502112 to 7.841667 | Away 6 touches again, with control records at 6.708333 and 7.841667. | Stock history only. No claim that the two-foot branch reached these events. |
| 8.059232 | Away 6 strikes a pass naming Away 8, chosen at tick 144. | Independent second release. Away 6 is 325.309 mm clear in gait. |
| 8.520132 | Away 9 touches it first, also with a zero-swing receive command. | Left toe is 279.451 mm clear. The intended Away 8 is 8.981 m clear. |
| 10.691667 | Home 10 strikes while Away 9 chases with a 0.45 s old ball estimate. | Independently start at Away 9's original touch. Home 10's left toe misses by 77.282 mm. |
| 10.700000 and 10.900000 | Home 10 touches again, then records control. | Those are separate stock events. No possession result follows from this probe. |

### Why the first touch fails

At tick 79 Away 11 chose the point (1.329589, 4.271634) m.
The eventual request was 9.618268 m/s and the effective striking speed was 9.5 m/s.
The true release was step 565 plus 0.8410124596461038, from (2.472560, 18.076153, 0) m with height measured at the bottom of the ball.
Its outgoing velocity was (-2.043694, -13.109461, 0.152594) m/s and spin was (-1.837924, -2.486340, 8.718228) rad/s.
All 162 clipped and whole intervals matched the recorded flight in position, velocity and spin.

Home 10 closed from 8.192 m at tick 94 to 4.048 m at tick 111 and 1.304 m at tick 121.
At the actual hit, step 726 plus 0.0944784405809191, the root separation was 1.302 m.
The selector's 1.155 m belongs to the following 20 Hz frame.
Away 6 had a fresh sighting, while Home 10's ball estimate was 0.10 s old.
Home 10's closest boot marker was still 1.727 m from contact.

Away 6's body faced 1.234687 rad and the last gaze was 1.233723 rad.
The runner was moving 2.081 m/s to the right and 0.133 m/s backward in body coordinates.
The ball was 607 mm ahead and 37 mm to the right.
The single match boot was almost exactly 400 mm straight ahead.
The fitted right toe was only 182 mm ahead and 416 mm to the right.
The 3D centre distance was 569 mm against a combined marker and ball radius of 165 mm.
The toe was approaching the ball at 1.169 m/s along the separation direction when the stock model responded.
No extrapolated arrival is assigned to that miss.

### What the existing viewer shows

These are signed clearances in mm at the exact stock instants.
Positive values mean daylight and negative values mean overlap.
The last three columns use the original skinned shoe triangles, separate from the first column's physical spheres.

| Actor | Gait marker | Gait skin | Viewer with empty events | Original viewer |
| --- | ---: | ---: | ---: | ---: |
| Away 6 | +404.209 | +396.422 | +370.042 | -0.054 |
| Away 9 | +279.451 | +269.009 | +292.060 | -0.293 |
| Home 10 | +77.282 | +66.396 | -40.827 | +0.006 |

The original event cue puts the visible shoe on the ball.
On Away 9 the displayed right shoe even differs from the nearest physical left toe.
The empty-event adapter still adjusts footprints.
Removing the adapter entirely leaves Home 10's skin 49.500 mm clear.
[The full comparison](trial9.json) measures all eleven stock events on the CPU with the original animator.
The later leg-pose change was excluded.
There was no browser, GPU or visual inspection of newly rendered footage.

## What survived other starts

| Conditional measurement | Six historical openings | Six configurations on two new seeds |
| --- | ---: | ---: |
| Pass strikes by 30 s | 45 | 49 |
| First in-window teammate touches | 36 | 38 |
| Of those, named recipients | 32 | 34 |
| Teammate touches under closing pressure | 9 | 5 |
| Actual unassisted teammate entries through the stock instant | 0 | 0 |
| Next actors with a qualifying observation for the separate reaction | 39 | 44 |
| Actions launched during the flight | 4 | 8 |
| New geometric entries from the reaction | 0 | 1 early |
| Exact gains / losses from the reaction | 0 / 0 | 0 / 0 |

The independent new starts were 9885800 and 9885801.
Each was tested with its normal setup, reversed ends and exchanged tactical plans.
Treat the six configurations as paired stress checks.
All starts are now used.
[All original passes](results/original.csv) and [all new passes](results/heldout.csv) keep the intended recipient, actual next player, retouches, arrivals beyond the selection window, opponent-first events and misses.

**One useful exception came from the separate action arm.**
On the normal 9885800 opening Home 6's fresh receive observation at 20.15 s triggered a fitted right-leg action.
Its toe entered at 20.797866 s, 38.280 ms before the original touch.
The opposite foot was 559.587 mm clear and the next player was 4.936 m clear.
Withdrawing only that receive signal from the overlay restored the 326.812 mm miss.
The forecast supporting foot had no retained plant at any of the three check times or at entry.
The toe met a ground ball with a downward normal, leaving simultaneous ground response unverified.
This is a geometric opportunity, with no evidence of secure control or an exact transfer.
[The exception record](early.json) retains the trigger, input motion, mirror, independent timing and negative control.
The opposite result is preserved too.
In the changed plans on 9885800 the gap for Away 10 grew by 121.329 mm.

## Repeat and review

The only checkout used was $EXPERIMENT_CHECKOUT at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The local working branch is t3/football-32-can-real-boots-reach-the.
All 20 new source, test and documentation files are under research/phase1/transfer.
The [optional patch](transfer.patch) applies directly to that base without other study patches.
It passed a [private index apply and byte check](checks/patch.txt).
The checkout already contains the additions.
No tracked file, real index, shared installation, original checkout or remote was changed.

Run this one command for a freshly budgeted local repeat with the existing low-priority single slot.

```sh
bash $PHASE1/transfer/repeat.sh
```

It uses Node 24.13, the shared read-only Three installation, the existing archived Feet control and this folder's inputs.
It checks the source and input freeze, runs the 24 focused tests, regenerates the focal proof and both opening sets, rechecks the early entry and compares all nine output files byte for byte.
[The full repeat passed](checks/repeat.txt).
An [offline read of the receipt](checks/offline.txt) and fresh stock generation agreed without loading the optional Three installation.
The optional --prefixes flag adds six longer 300 s parity runs.
Those longer runs were verified separately during the study.
The [standalone command guide](<$EXPERIMENT_CHECKOUT/research/phase1/transfer/README.md>) also gives a dependency-free focal check using the repository's own assets.

See [methods and limitations](EVIDENCE.md), [predeclared rules](protocol.md), [13 rounds of feedback](feedback.json), [frozen inputs and code](freeze.json), [summary](summary.json) and [resource ledger](cpu.jsonl).
The first historical run was the development comparison.
The isolated follow-up on the new early contact was an audit of a known exception.
No acceptance seed, new release, new controller setting or extended ball path was introduced after the freeze.

## Local checks and budget

Work started at 10:15 UTC on 22 December 2026.
The measured runs, independent repeat and [evidence verification](checks/verify.txt) finished by 11:00 UTC, under 45 minutes of the 105-minute limit.
Through that verification the guarded jobs used 132.282 CPU seconds.
Charging the larger of child CPU and elapsed time after admission gave 134.811 seconds.
The largest such batch was 9.510 seconds.
The [ledger](cpu.jsonl) also records final package checks.
It excludes time waiting on the shared lock and does not measure shell or limiter overhead.
All experiment jobs ran serially under the shared low-priority slot with a 38 s process lifetime and at most 34 s admitted per batch.
The first [red check](checks/red.txt) failed because the new sweep module was absent.
It was followed by the [passing sweep checks](checks/sweep.txt), [focused suite](checks/tests.txt) and byte-for-byte repeat.
No full release suite was run for this local research patch.
No other checkout, agent, browser, GPU, installation, publication or remote write was used.
The prior untracked .entire directory was left alone.
[The manifest](SHA256SUMS) covers the saved inputs, evidence, command scripts, reports and patch.
