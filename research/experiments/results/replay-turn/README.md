# A player can travel backward while the replay blends a forward run

At 13.75 seconds of the reference match, City 8 moves at 4.15 m/s almost directly backward relative to his facing. Yet the forward locomotion clips contribute 79% of his base gait. Start here when diagnosing awkward turns or sliding in 11v11. This example is reproducible from the game alone.

## What was measured

[Public replay samples](seed-83167.csv) from revision b6d432ef83b4e423253fd8e22000224c1ee2cc88, reference seed 83167. These times are on the match clock. Each sample is a recorded player state plus a reconstruction of the base blend before contact, gaze, torso and leg adjustments. We did not measure final mesh slip or score visual quality.

| Player at 13.75 s | Speed (m/s) | Travel minus facing | Forward weight | Side weight |
|---|---:|---:|---:|---:|
| City 8 | 4.15 | -176.2 degrees | 79.4% | 20.6% |
| City 11 | 3.56 | -171.8 degrees | 95.1% | 4.9% |
| Liverpool 10 | 3.71 | -2.8 degrees | 94.4% | 5.6% |

From 13.50 through 13.90 City 8 turns his body from 10.6 to 148.1 degrees, while the direction of travel changes from -53.3 to -93.2 degrees. The recorded body direction already diverges from motion before rendering. City 11 provides another example of backward travel. Liverpool 10 is a forward-running control at the same time.

## Where to look

1. [Runner movement](../../../../src/small-match/movement.ts) advances gait phase from speed magnitude. In [the recording](../../../../src/eleven/recording.ts) the same player has a facing, velocity and one effective boot with its own phase. Changing facing in the simulation also affects physical contact and observations.
2. [The gait blend](../../../../src/body/controller.ts) measures sideways motion from the magnitude of the lateral component. Motion straight ahead and straight backward both have little lateral speed. Both can therefore get a large Walk, Jog or Sprint weight.
3. [The match renderer](../../../../src/body/match.ts) computes signed fallback cycles, but a recorded boot supplies phase directly when available. Reversing only the fallback cannot resolve this sample. [The clip list](../../../../src/body/movement.ts) has forward and lateral locomotion without a dedicated backpedal.
4. [Contact presentation](../../../../src/body/contacts.ts) infers a reaching foot. [The animator](../../../../src/body/animation.ts) then adjusts the skeleton. A planted-foot discontinuity, a camera jump and a facing mismatch are different hypotheses. The blend evidence does not establish which dominates the final image.

## Reproduce from the reference fixture

Use the pinned source, Node 26.15 and the tracked public/motion/actions.bin. No browser, private observation dump, movie or training checkpoint is required.

- Create the fixture with reference(83167). Use record(fixture, 200) and append the first two packets to an Archive. Use frame(tick) to read integer ticks.
- Parse the motion binary with parseMovements. For each player start with initialWorld(motion).player at tick 200, the start of the warmed strip covering tick 275. On each tick through 300 copy the recorded facing and speed. Set the two velocity components for gait to 20 times the displacement from this frame to the next. Call gait(motion, player, true, 0.05).
- Save ticks 250 through 300 inclusive. Forward weight sums Walk, Jog and Sprint. Side weight sums SideLeft and SideRight. Idle and Kick are excluded. For the recorded travel direction use atan2 of the recorded vy and vx, not the finite difference used by gait. Wrap travel minus facing into the signed half circle. The phase column is the recorded boot phase in radians before the renderer's stance offset. Values are rounded to six decimals.

For a future visual check, keep the same recording and compare forward, lateral and backward travel at the same elapsed times. Measure world-space planted foot motion, abrupt changes when support ends, ball contact timing and whether forward playback and seeking agree. Keep player coordinates, actual impacts, misses and the ball path unchanged. An upper-body lean adjustment alone cannot change the base gait weights. This record ships no pose correction.
