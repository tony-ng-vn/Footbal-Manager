# Turning under changing requests

At fa0d8af9 the production motor and player decision files match f56db29e.
Run from the checkout root with Node 24 or later (tested on Node 26.15.0).

```sh
mkdir -p artifacts/foundation
node research/foundation/turn.ts > artifacts/foundation/turn.json
```

The Node load hook targets two exact source expressions in memory, checks that each occurs once and removes itself after loading the modules.
It does not write to the source tree.
The stock branch runs the original expressions.
The experiment checks repeatability on seed 42 with stock settings and on 96777 with a support-limited candidate.
It tests fresh starts only.
Hidden yaw rate in the experimental WeakMap would need to become explicit motor state for checkpoints, period boundaries, reach prediction and training.

## Hypothesis and decision rule

Can bounding angular acceleration reduce abrupt heading reversals while keeping the same swing alignment and support rules?
Require a reduction in rapid reversals and at most one 50 ms decision interval of extra wait for the first nonzero prepared swing in each controlled turn.
This is a conservative engineering screen, not an empirical human reaction limit.
A physically justified delay might be desirable, but would require the brain to predict it.
Do not treat fewer flips alone as success.

## Reproduced incident

At 8.787827 s home-9 receives on seed 42.
The player recovers after the touch, braking toward its current position and tracking the bearing to the ball.
At 9.15 s the 350 ms just-touched interval has elapsed and the player chases to prepare a pass.
The same chosen pass point (3.126, -1.145) persists through the next request.
A fresh ball observation on both ticks rules out a lost sighting.
The difference between the ball bearing and pass line crosses the 1 radian route threshold inside 2 m.
The chase changes from facing the pass line to facing the ball.
See [approach and recovery](../../src/small-match/player.ts) and [steer](../../src/small-match/movement.ts).

| Time s | Speed m/s | Heading rad | Request rad | Bearing rad | Absolute gap rad | Next yaw rad/s |
|---|---:|---:|---:|---:|---:|---:|
| 9.10 | 0.03 | -1.341 | -0.932 | -0.932 | n/a | +6 |
| 9.15 | 0.00 | -1.041 | -1.686 | -0.773 | 0.913 | -6 |
| 9.20 | 0.45 | -1.341 | -0.657 | -0.657 | 1.040 | +6 |
| 9.25 | 0.89 | -1.041 | -0.592 | -0.592 | 1.116 | +6 |

The support flag stays at -1 throughout these rows.
The motor limits yaw rate but allows an instantaneous sign change, including while unplanted.
The 20 Hz sample shows a 240 rad/s^2 finite difference.
Replaying 8.80 through 9.65 s requests at 120 Hz from the recorded body and gait without opponents or ball gives 1440 rad/s^2.
The reversal predates skeletal posing.
A 0.30 radian rotation sweeps the nominal 0.4 m boot about 12 cm at a stationary root, before ankle compliance.
Changing this has consequences for contact.

## Comparisons

Use one-second, constant pass requests at 45, -90 and 165 degrees from 0, 3 and 6 m/s, with additional stationary pivots.
These 12 controls start on support -1 and measure preparation, not success against a ball.
All respect the original 6 rad/s and 9 m/s^2 limits.
The actuator approaches a stopping-speed envelope with a bounded yaw rate change per 120 Hz step.
The grounded variant preserves angular speed in flight as a constant-inertia approximation.
The request variant interpolates the requested orientation over a 0.75 to 1.25 radian route gap, leaving the destination logic unchanged.
The constants are sensitivity tests, not measured physiological bounds.

Run each variant with full decision feedback for 11 s in the reference fixture and a second seed 96777.
A flip is an adjacent pair of 20 Hz heading rates of opposite signs, both magnitudes over 4 rad/s.
Counts include all 22 players.
The event column counts raw touch and strike events including repeated impacts.
The total yaw column uses the isolated seed 42 command tape.

| Variant | Flips 42 / 96777 | Events 42 / 96777 | Total yaw rad | Worst extra wait ms |
|---|---|---|---:|---:|
| Stock | 8 / 4 | 7 / 13 | 4.20 | 0 |
| Request only | 4 / 3 | 8 / 10 | n/a | n/a |
| 60 rad/s^2 | 0 / 0 | 8 / 20 | 3.32 | 92 |
| 120 rad/s^2 | 0 / 0 | 15 / 8 | 3.30 | 92 |
| 240 rad/s^2 | 1 / 0 | 7 / 18 | 3.74 | 75 |
| 120 grounded | 0 / 0 | 8 / 18 | 3.30 | 92 |
| 240 grounded | 0 / 0 | 19 / 34 | 3.74 | 75 |
| 120 grounded + request | 0 / 0 | 7 / 19 | n/a | n/a |
| 240 grounded + request | 0 / 0 | 7 / 58 | n/a | n/a |

All combinations are in the JSON.
Request-only still reaches 240 rad/s^2 at 20 Hz on seed 42.
At 120 grounded the 45 degree approach from 3 m/s misses a support window, shifting first swing from 150 to 242 ms.
The stationary 45 degree pivot loses only 25 ms.
Holding rate in flight removes measured airborne angular acceleration in these controls, but can carry a turn beyond its target.
Peak body rate change is independent of whether the velocity vector turns at the same rate.
At 6 m/s a purely lateral 9 m/s^2 acceleration would require a 4 m velocity-path radius on continuous support, while facing can vary independently.

## Decision

Reject direct adoption of all screened limits.
The contact burst on the second seed includes repeated home-7 and away-3 impacts near 7.29 s.
Divergent trajectories prevent attributing each extra impact directly to yaw.
Eleven seconds is too short to infer season or match outcomes.
A better follow-up would schedule preparation against the next reachable plant and feed the same turning horizon to reach prediction and execution.
Test mirrored support, pressure, ball position perturbations and restoration of angular state before changing gameplay.
