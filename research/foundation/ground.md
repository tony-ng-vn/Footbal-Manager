# Can the same stance drive the match, the forecast and the body?

This is a working opt-in TypeScript experiment on experiment/movement-foundations.
The default match and existing archive behavior remain available.
Question: does making steering depend on the current foothold improve believable redirection and preparation without introducing unsupported travel or unnatural touches?
Use three paired command sequences and short 3v3 and 11v11 matches.
Compare the original motor, new motor alone, then the same motor with a short private forecast.
Check stance reach, abrupt yaw reversals, flight duration, body coordination, passive contacts and strikes together.
Keep as an experiment if any of these expose unexplained failures.
Goals are consequences of the simulation, never an optimization target.

## Mechanism

A horizontal change of momentum requires an external impulse.
In free flight the horizontal velocity and yaw rate persist unless something external intervenes.
Ground support can generate a change of velocity, and the useful direction depends on where the leg lands relative to the moving body.
See [mechanics](mechanics.md) for the human evidence and the limits of an inverted pendulum model.
The old motor already limited velocity changes but did not persist a loaded point or yaw momentum.
The display inferred a footprint from the middle of a later interval and leaned by facing rate times speed even when velocity was not turning.

1. [Movement](../../src/small-match/movement.ts) now accepts an optional grounded mode.
   At 120 Hz the runner's horizontal position and velocity approximate the mass centre and specific momentum.
   Yaw rate represents angular momentum per constant yaw inertia.
   At stance entry, estimate the next midstance location from velocity, offset it against the requested impulse and sideways for the supporting leg, and cap projected placement at 46 cm.
   Hold the point through the step.
   The lever from that point to the body limits acceleration authority along the request.
   Ramp acceleration rather than reversing it immediately.
   Apply the existing body collision solver after steering.
   The rolling speed cap, stance envelope, 65 rad/s^2 yaw bound, 3.6 m/s^2 braking estimate and response constants are engineering approximations.
   The code does not solve actual force plates, vertical impulse, friction cones or variable inertia.
2. Use a shorter loaded arc at higher speeds.
   Release the leg if horizontal distance exceeds 55 cm while moving faster than 0.25 m/s.
   Advance the free leg at least 14 radians of gait phase per second during unsupported travel.
   This timing is a proxy for swing completion.
   The 120 Hz motor still owns preparation, swing slew and interruption.
   Support used for an impulse and support available at the end of that substep can differ by one substep.
3. [Forecast](ground.mjs) uses a private copy of this exact motor state, the perceived rolling velocity and the real swept ball solver.
   Try the incumbent and three candidate leads at a fresh decision within 3.2 m.
   Simulate up to 650 ms including the first 100 ms after a possible contact.
   Score exit velocity error, delay and subsequent separation, with a switching margin.
   Each rollout reports first actual contact under a frozen request, not a guaranteed global earliest arrival.
   The rolling spin estimate is derived solely from observed velocity.
   No future outcomes or hidden opponent plans enter a live policy.
   The experiment hooks the shared player decision return and motor factory in memory only.
   It revises nearby aimed swings, not all team races, pass choices or off-ball interceptions.
   The controlled drills have accurate current ball velocity and thus easier information than a match.
   Ankle compliance, other bodies and unexpected contacts are absent from this prediction.
4. [Recording](../../src/eleven/recording.ts) optionally retains seven floats per player per 20 Hz row for support coordinates, heading, side, acceleration and yaw rate.
   This adds about 66.5 MB for 90 minutes of 22-player recording, excluding object overhead.
   No load buffer is allocated for the default path.
   [Footprints](../../src/body/contacts.ts) read the achieved point on ordinary strides, still allowing ball avoidance and event overrides.
   [Match poses](../../src/body/match.ts) average the forces and yaw on the observation clock.
   [Animation](../../src/body/animation.ts) distributes the inferred force direction and opposing twist through the pelvis and spine, carrying the captured arms with the shoulders.
   This replaces the prior lean estimate when those data exist.
   It cannot reproduce residual whole-body angular momentum after the motor stops.
   The effective impact boot is still 40 cm ahead of the pelvis before compliance.
   There is no independent swinging foot trajectory in the collision solver.

## What failed and why

The [causal replay](causes.md) revises the original interpretation of repeated contacts.
All 131 fast repeats in the previous planner's 3v3 results were passive.
Five grazes during the yaw trial were outside the powered contact cone before a valid strike.
A rolling prior removed two false forecasts but can be wrong immediately after a deflection.
A decision can also abandon a viable target before completion.
The previous turn estimate ignored the possibility of missing an entire planted preparation window.
The new local rollout addresses some of these errors.
The broader team models still use approximate travel times.

The first grounded drill overshot the final destination by 1.59 m.
Reducing the steering controller's assumed available braking from 7.2 to 3.6 m/s^2 brought this below 1 cm.
That change anticipates the loss of steering during flight.
In four development 11v11 starts with forecasting, 5665 of 49985 loaded substep samples observed at 20 Hz put the body over 60 cm from its anchor.
Limiting stance travel and adjusting launch reduced this to 2033 of 46367.
Early release removed most remaining outliers but unsupported travel could last 11 consecutive samples in one motor-only match.
A failing slow-step test isolated distance-based phase progression as the cause.
A swing clock independent of translation during flight reduced the longest sampled interval across the final runs to four samples.
The final combined development count was 1 of 45505, while seed 965827 still showed outliers.
Do not interpret the threshold test as independent proof of realistic reach.

## Final observations

Each autonomous run lasts 30 s.
Development seeds were 42, 83167, 771231 and 166753.
314159 and 965827 exposed the flight issue and became development evidence.
647209 and 809012 were fresh for the final comparison.
Exact event replay was checked twice on 809012 in all modes.
An abrupt reversal means consecutive 50 ms heading rates with product below -16.
Repeat means two consecutive contact events by one player less than 100 ms apart.
Count physical strikes separately from all contacts.

| Fresh pair | Reversals | Contacts | Strikes | Repeats | Goals | Wall ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 3v3 original | 34 | 107 | 24 | 49 | 1 | 52 |
| 3v3 support | 0 | 168 | 19 | 109 | 1 | 60 |
| 3v3 support and forecast | 0 | 184 | 22 | 106 | 0 | 104 |
| 11v11 original | 38 | 67 | 28 | 13 | 0 | 375 |
| 11v11 support | 0 | 76 | 19 | 37 | 0 | 400 |
| 11v11 support and forecast | 0 | 47 | 21 | 4 | 0 | 522 |

The short headless timings include collecting frames.
They are one local pass, not a sustained throughput guarantee.
A rate limit directly suppresses rapid reversals, so the zero count alone cannot establish quality.
In 11v11 the forecast recovered two strikes relative to support alone, while 3v3 still has many passive contacts.
Other seeds showed the opposite trend for repeats.
The new matches are deterministic on the checked seed, but the paths diverge early.
A goal difference cannot by itself be identified as an improvement.

## Compare the body

[Human evidence](human.md) covers CMU 11_01, Apple Vision on the supplied synthetic video, a published Kimodo SOMA result and DeepPhase data.
There was no new model training or synthesis.
Use [coordination.mjs](coordination.mjs) to measure the actual final bones around each version's first strike and the human's peak toe speed.
The human take has no synchronized ball.
Different approach speeds, physical situations and the 120 versus 30 Hz sampling difference limit inference.

| Kick property | CMU | Production | Grounded |
| --- | ---: | ---: | ---: |
| Mean hip speed 350 ms before, m/s | 2.71 | 4.60 | 3.98 |
| Peak trunk tilt before, degrees | 18.56 | 11.01 | 21.29 |
| Hip height range first 340 ms after, cm | 18.18 | 4.62 | 4.58 |
| Peak toe height first 340 ms after, cm | 56 | 17 | 14 |
| Peak shoulder to hip twist first 340 ms after, degrees | 42.44 | 48.38 | 46.24 |
| Peak twist 340 to 1340 ms after, degrees | 42.61 | 2.68 | 5.84 |
| Widest hand spacing in that recovery, m | 0.83 | 0.68 | 0.69 |

The controlled moving-ball strike came at 2.301 and 2.378 s with ball speeds of 14.91 and 14.87 m/s.
The trial leans into the approach more convincingly but both actors lose the leg lift and rotation too early.
The strike track is fitted around contact, fades by 390 ms and is replaced by a gait driven by root motion.
The motor does not carry separate segment momentum into recovery.
The low-toe horizontal speed proxy fell from 0.31 to 0.19 m/s during the turn and 0.15 to 0.11 during the strike.
It rose from 0.40 to 0.76 in the receiving drill.
This tracks a toe under 8 cm on consecutive same-side supports, including normal foot roll.
The receive slowed the initial outgoing ball from 3.95 to 2.95 m/s, then lost close control.
The scripted carry request kept pushing through the ball, generating 89 contacts versus 64.
It is a failed turn and carry, not evidence of a controlled dribble.
The independent incoming ball and real contact solver remain active.
The controlled harness omits opponent collisions and match ankle compliance.
Keep the candidate opt-in.
The next discriminating comparison is a dynamically reachable free foot and measured post-impact swing continuation under a changing request, with pressure and misses retained.

## Reproduce

Run in this worktree with locked dependencies, Node 26, Chrome, Python with Pillow and ffmpeg.
The historical actor requires f56db29e in local Git.
Run serially.

```sh
mkdir -p artifacts/foundation
node --test tests/ground-step.test.ts
node research/foundation/human.mjs
node research/foundation/ground.mjs
node research/foundation/coordination.mjs
node research/foundation/broadcast.mjs --mesh
node research/foundation/broadcast.mjs
python3 research/foundation/film.py
python3 research/foundation/film.py --slow --overlay
```

The mesh movie uses the historical production actor on original motor frames and the experimental actor on new frames.
The camera follows each pelvis with the same orientation, scale and illumination.
CMU is aligned to the experimental kick only.
The [diagnostic films](film.md) and broadcast retain the prior backward-gait refinement on the original side, so they isolate this round of work.
The broadcast uses the actual Three.js pitch, camera and all players through the archive for seed 42.
These are offline renders at fixed simulation times, not real-time frame pacing measurements.
The unmodified gameplay browser checks exercise the default configuration.
No cross-browser parity claim is made for the new headless policy.
