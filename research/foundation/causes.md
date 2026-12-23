# What failed when contact planning and yaw changed?

Re-evaluate the experiments at 6572c2fa independently of subsequent motor work.
The question is whether an apparent failure comes from the actuator, the forecast, a changed request or the measurement.
A change in goals alone cannot answer this.
Keep the first changed target per 45 s fixture, compare the next 750 ms from that decision and count all fast repeats separately.
These six starts were previously inspected, so this is diagnosis, not validation.

```sh
mkdir -p artifacts/foundation
node research/foundation/causes.mjs > artifacts/foundation/causes.json
```

The script loads the pinned TypeScript from Git, including the prior planner and the grounded yaw model.
It asserts source substitutions and identical first proposals between stock and single-intervention runs.
Stock scores candidates without applying them.
Once changes only the first command for one tick.
Hold reuses that command up to ten ticks, subject to restart, recovery and recent-contact guards.
Continuous replans with the original algorithm.
Hold is an explanatory counterfactual only.
It may ignore an important new observation.
No oracle variables are available to the candidate selector.

## First contact prediction

Replay the proposed command for 500 ms on a private single-player copy.
Use the same recorded starting boot, gait and current observer position in all columns.
Compare estimated velocity with zero spin, estimated velocity with a pure rolling prior, and the actual physical ball state as an offline control.
The last column is the first real contact in the multi-player hold trial.
Times are seconds on the match clock.
A dash indicates no collision within the forecast horizon.

| Players / seed | Observer | Decision | Zero spin | Roll | Physical state | Hold |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 6 / 42 | home-9 | 4.05 | 4.100 | 4.093 | 4.279 | 4.279 |
| 6 / 83167 | away-9 | 2.60 | 2.658 | 2.649 | 2.794 | 2.794 |
| 6 / 940731 | away-7 | 3.50 | 3.803 | 3.850 | 3.841 | 3.841 |
| 22 / 42 | home-6 | 5.90 | 6.319 | - | - | - |
| 22 / 83167 | away-6 | 6.90 | 7.383 | - | - | - |
| 22 / 940731 | away-5 | 7.95 | 8.139 | 8.121 | 8.069 | 8.069 |

- At 5.90 s on 42 the ball is moving across home-6 at about 1.92 m/s.
  A zero-spin ground ball slides and [turf friction](../../src/small-match/turf.ts) rapidly changes its velocity.
  Restoring just the observed physical spin eliminates this predicted strike and the other false 11v11 prediction on 83167.
  Restoring just the actual velocity still predicts strikes at 6.319 and 7.376 s.
  Initializing horizontal spin to (-vy, vx) divided by ball radius from measured velocity removes both false positives without privileged information.
  This is a conditional model for a rolling ball.
- In the first two small-match probes, the sensed velocity along x is -0.91 and +0.80 m/s while actual x velocity is +0.28 and -0.24 m/s respectively.
  The observed position is fresh but the finite difference spans a reversal and the ball is about 8 mm above the turf.
  The rolling prior worsens both forecasts.
  Bracket slip and roll or reduce confidence after contact rather than feeding true spin into the controller.
- On 11v11 seed 42 the live brain keeps the same carry aim but withdraws its 4 m/s swing after 150 ms.
  The lateral distance from the player to the ball-to-aim line exceeds 20 cm at 6.05 s (23.1 cm).
  It switches to repositioning even though the boot has just reached 4 m/s.
  Holding the request still misses.
  Correcting the decision threshold alone cannot rescue this prediction.
- On 3v3 seed 940731 the same intervention has the opposite consequence.
  With the original command, the one-tick change or continuous replanning, home-9 strikes at about 3.983 s.
  Holding the proposed carry lets away-7 strike at 3.841 s, matching the isolated physical forecast.
  The planner found a feasible trajectory that repeated decisions abandoned.
  This establishes first contact only, not retained possession or a better tactical choice.

## What the repeats represent

The 3v3 planner produced 24, 47 and 60 consecutive same-player impacts separated by less than 100 ms.
Every one of the 131 later impacts was passive.
Of these, 87 occurred within the same 50 ms decision interval as the previous impact.
The corresponding stock counts were 20, 15 and 31, including 27 same-interval repeats.
For 11v11 all 38 planner repeats were passive, including 18 in the same decision interval.
The engine can resolve several impacts per command.
Count released swings, glancing contact episodes, possession after separation and contested compression separately.
Do not suppress physical impulses to reduce an event count.

The [prior yaw screen](turn.md) found a 92 ms delay until first power after a 45 degree change at 3 m/s, versus 25 ms in a stationary pivot.
A missed plant can explain a valid wait.
The deeper mismatch is that [arrival](../../src/small-match/perception/reach.ts) projects speed onto one direction with immediate acceleration and default reach 55 cm.
The [brain](../../src/small-match/player.ts) estimates release from yaw error divided by maximum turn rate plus windup, overlapped with translation.
It omits angular acceleration, phase, side and interruption of preparation during flight.
The motor requires a continuous aligned plant before ramping power.
Consequently the forecast is optimistic exactly when the yaw change costs a step.

For grounded yaw at 120 rad/s^2 on 96777, away-3 requests a carry at 8.50 s with 2.7 m/s prepared swing, heading error 0.0034 rad and an unspent foot.
The next five real contact checks before 8.55 s have facing-to-normal dot products from 0.796 to 0.815.
All are below cos(0.6) = 0.825, so [contact](../../src/small-match/rules/contact.ts) treats them as passive.
A powered strike occurs at 8.575 s and the brain requests zero swing by 8.60 s.
The repeated grazes are consistent with the simulated geometry.
This does not establish human realism or prove the discrete impulse solver is free of chatter.
For an aligned 21 cm contact radius the lateral offset allowed by that cone is about 11.9 cm at impact.
The approach controller permits up to 20 cm before requesting a swing.
That may be reasonable during approach if alignment is closing, but it is insufficient to predict successful release.

Use the motor to estimate the first feasible strike including heading, plant, swing buildup and contact normal.
Keep an achievable plan while it remains competitive and revise it when uncertainty, opposition or support changes.
Expose the resulting support and actual contact episode to the match view.
A renderer inferring a new action per event risks replaying a single sustained graze as many deliberate attempts.
