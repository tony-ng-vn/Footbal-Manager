# Independent probes before opening the reserve

These checks use synthetic inputs or previously used development cases.
They contribute zero new starts to the acceptance sample.
Read the frozen [first protocol](protocol.md), the [panel rules](panel.md), the [test log](development-feedback.json) and the [input receipt](../../receipts/joint-freeze.json) for exact thresholds, provenance and the scope of each claim.

## What actually changed

[Joint.patch](../../Joint.patch) touches four runtime files and three tests.
The tests in tests/turf.test.ts, tests/full-player.test.ts and tests/eleven-shape.test.ts fail in four places on old source and pass 34 of 34 on joint source.
The three pre-existing model checkpoints omitted by the first private export caused the adjacent possession test to fail to load.
Restoring only the original tracked JSON files by commit in both exports gave 40 of 40 additional passes.
See [the first failure](adjacent-tests.log), [the fixture hashes](checkpoints.json) and [the rerun](adjacent-retry.log).
The public reference roster, tactics, motor, contact rules and presentation did not change.

### Rolling and settling

The exact patch moves the existing match ground update into src/physics/motion.ts.
The match imports that same advance function through src/small-match/turf.ts.
This also changes users of the earlier laboratory integrator.
After a settling impact the unused time now goes through the same ground update.
There is no second drag, rebound or acceleration rule in the observer test.

For no slip, let a be the rolling deceleration, b the game's quadratic drag per mass divided by 1 plus the thin shell inertia ratio, and u the initial speed.
Integration of dv/dt = -a - b v^2 gives range log(1 + b u^2/a)/(2b) and time atan(u sqrt(b/a))/sqrt(ab).
This independent prediction checks a shared error that an equality test on two imports could miss.
The old lab missed all 24 original 120 Hz rolls by more than 1e-5 relative.
The largest relative range error fell from 0.0824293 to 2.3617e-7 at 120 Hz and to 1.4761e-8 at 480 Hz.
The 120 Hz stop was recorded between 0.000323 and 0.007983 seconds after continuous rest.
There was no measured energy increase, continued motion or post-stop drift in the 63 tested roll and spin cases.

All 75 fixed match ground calls were unchanged.
The old lab differed from the match on 60 of those, and the new lab differed on zero.
On 54 known gravity-only landings the old remainder differed from an independent impact followed by the original match ground calculation in every case.
The maximum joint component difference was 1.11e-16, under the 1e-10 threshold.
All 24 nonsettling controls were unchanged.
These are properties of the simulated law, with no claim of real turf calibration.
See [recorded ground states](r1.json).

### A private observer at rest

The forecast in src/small-match/perception/sight.ts keeps the old stopping time, travel and positions.
It zeros only the predicted velocity on or after that observer's computed stopping time.
For vx = 0.21 m/s, vy = 0 and t = 0.15 s, stock still reports 2.3314683517128286e-17 m/s at x = 0.014699999999999998 m.
A stationary runner at x = 0.6714220000000001 m then gets 0.1546875 s instead of the direct 0.154 s.
Joint gives exactly zero speed and 0.154 s with an identical point.

Across 276 queries there were zero position differences and zero pre-stop velocity changes in 132 early samples.
There were 36 nonzero stopped speeds in stock and zero in joint.
The direct late meeting failed on 24 of 52 approaches in stock and zero in joint.
The 20 early meetings remained identical, including their differences from a direct endpoint query.
All four early exits agreed.
There were 144 hidden-input trials, including 24 expired tracks, and ten changed late forecasts.
Changing the hidden true ball state did not leak through.
This does not establish continuous first interception, a better pursuit policy or an exact physical model in private memory.
See [the forecast and arrival records](r2.json).

### Tactical margin and retained failure

The new comparison in src/eleven/decisions.ts uses the allocated area, signed shift and role adjustment before the final world coordinate can round a tie across the one-metre cushion.
It retains the ordinary comparison behind the origin.
The exceptional comparison uses exact binary64 inputs.
The oracle instead represents those input values as fractions and evaluates the intended slot directly.
Python Fraction independently agreed on all 6,230 testable signs.
Six observations lacked a usable line.

The minimum positive example uses home-9 on a 105 m pitch, private line 2 m, plan shift -3 m, ball forward 0.38 m, slide 0.7, depth and front 0.39875, and zero duty offset.
The area exactly reaches 1 m.
Stock rounds it 3.55e-15 m beyond the margin and requests x = 0.4 m.
Joint requests x = -1 m.
A false tolerance change has moved a requested target by 1.4 m.
This is not a 1.4 m displacement of the player.

Across 302 nonnegative-depth observations, the correction removed 36 false checks and retained all 22 genuine overshoots.
An inverting role advanced by its duty still needed to check at roughly 2.953125 m of excess.
A further 5,796 raw sign tests at shape extremes yielded 782 old discrepancies and zero new ones.
Those are predicate tests rather than additional player actions.

The remaining limitation has a separate witness on the ordinary away-8 role.
Use forward -1.25 m, line 1.714062500000001 m, shift 3 m, slide 0.7, half-length 52.5 m, zero offset and blended depth -0.026874999999999982.
The exact excess is 1/18014398509481984 m.
Both versions round that to zero and miss the check.
With the line one binary64 step lower, the true sign remains positive but both now check.
The two x targets are -1.2150647176508607 and 0.13532433470474237 m.
Four of six prior negative cases and 12 of 126 additional negative cases fail in both versions.
Do not generalize to all depths.
See [pairs and immediate neighbors](r3-minimal.json), [all shape records](r3.json) and [the independent sign check](r3-fractions.json).

## Compatibility losses and measurement controls

The historical 2v1 lab kept every initial strike identical across 264 matched inputs.
Every later contact log and every final state differed numerically.
Only two of those 264 changed contact identities or control.
They were the two directions of the same ordinary 83167 trial, wait 12 ticks, with a loose ball replacing away-3 control.
Both directions belong to one start.

The older turf witness 9860124 is separate.
In the original wait-zero 2v1 the first pass at about 0.504 s is unchanged.
The fifth touch moves from 4.049441405 s to 4.050052232 s, crossing the tick at 4.05 s.
The recipient home-7 held control at tick 85 on stock.
The joint path remains loose at tick 120.
Both mirrored originals show the loss.
The six prespecified adjacent wait or defender-offset variants keep their control label.
It would be unsafe to reuse old control labels for a newly simulated dataset.

Both ordinary 15-second 3v3 clips first split in the ball position, at tick 52 or 53.
The first differing solver evaluation is settling call 115 in each direction of the version comparison.
Stock has no goal in the 83167 clip and joint has a home goal at 12.3645864 s.
This is a downstream version difference, with no inference of better performance.
The pass-through preserved all 12 checked replay or final-state hashes.
See [all historical trials](r4.json), [matched solver calls](r5.json) and [other direct consumers](consumers.txt).

The 2201 historical stock minute reproduces both the original path digest and off-ball report.
The advanced reversed 83167 minute challenges the second situation.
The same commands and physical states reproduced 1,798 factual intervals, including 170 actual contacts, on these two starts.
Canceling one positive requested swing at a time changed contact records on 126 of 961 trials.
Changing only the support command did so on zero of 905 trials.
These artificial swing cancellations are never applied in acceptance.
The four-context 2202 cost and outcome pilot is also excluded.
The summary rejected 13 damaged reports and a synthetic fall in assisted cover even when turn and return rates became zero.
See [the sensor and motion challenge](r9.json) and [the independent development recount](r9-cross.json).
