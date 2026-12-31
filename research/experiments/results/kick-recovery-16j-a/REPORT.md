# Phase 16J-A. What changes before the handoff?

Stopped at the diagnostic. The [subsequent closeout](README.md) archived this work without further intervention, training or gameplay changes. The evidence suggests a useful contact-to-footfall relationship. It has not identified a specific erroneous physical constraint to correct.

## Setup

The [locked plan](protocol.md) covers nine normal placements, two masses at each of two anchors and one clock-matched air kick per rate. One frozen CMU 11_01 player, 16E checkpoint 18, x = 0 cm. Offsets include the inherited x + 22 cm and y - 5 cm adjustment relative to the lab reference. Nominal mass is 430 g. Mass controls are artificial, with proportional inertia scaling. Native Apple arm64 MuJoCo 4.2.0, implicit integration. The -35 degree support limit and existing handoff at 1.36 s were retained. All results end at loss or 1.8 s. These runs cannot establish sustained locomotion.

There are 28 completed replays and 26 clean right-foot strikes. Two preliminary launches failed, one during imports and one at 0.14 s before impact when the recorder reused an inherited array name. Neither produced a completed trajectory or contributed scores. The corrected recorder uses its own buffer. Controller arrays were checked against the original actor. The protocol and checkpoint were unchanged.

## Results

Each pair is 4 kHz / 8 kHz. R is the first positive right ground load from 0.60 s. L is the longest continuous left load at or above 100 N between 1.10 and 1.36 s, excluding the latter. Third is the existing advancing third step by 1.8 s. Up means survival to that horizon. Move additionally requires the clean strike and controlled forward motion. Counts out of two are rate checks, not independent trials.

| Offset cm | Mass | Launch m/s | R onset ms | L ms | Third | Up | Move |
|---:|---:|---:|---:|---:|---:|---:|---:|
| -4.5 | 1.0 | 14.89 / 14.96 | 722.8 / 721.1 | 146.0 / 180.0 | 2/2 | 2/2 | 2/2 |
| -1.5 | 1.0 | 15.73 / 15.85 | 715.2 / 715.8 | 123.8 / 125.5 | 2/2 | 2/2 | 2/2 |
| -0.5 | 1.0 | 16.19 / 16.27 | 708.0 / 706.1 | 64.2 / 64.5 | 2/2 | 0/2 | 0/2 |
| 0 | 1.0 | 16.58 / 16.61 | 703.0 / 703.0 | 27.5 / 47.8 | 2/2 | 0/2 | 0/2 |
| 0.5 | 1.0 | 16.89 / 16.97 | 701.0 / 699.9 | 26.0 / 24.9 | 0/2 | 0/2 | 0/2 |
| 1 | 1.0 | 17.42 / 17.52 | 694.8 / 697.8 | 40.0 / 40.0 | 0/2 | 0/2 | 0/2 |
| 1.5 | 1.0 | 17.81 / 18.06 | 696.8 / 696.0 | 38.8 / 31.2 | 1/2 | 0/2 | 0/2 |
| 2 | 1.0 | 18.26 / 18.44 | 694.0 / 693.9 | 24.0 / 15.8 | 0/2 | 0/2 | 0/2 |
| 2.5 | 1.0 | 18.65 / 18.84 | 692.5 / 693.1 | 22.2 / 17.0 | 0/2 | 0/2 | 0/2 |
| Air | - | - | 734.3 / 735.8 | 45.5 / 45.2 | 1/2 | 0/2 | - |
| -4.5 | 0.5 | 15.90 / 15.95 | 738.0 / 736.1 | 132.8 / 120.0 | 2/2 | 1/2 | 0/2 |
| 2 | 0.5 | 19.58 / 19.75 | 727.0 / 727.8 | 103.0 / 106.9 | 2/2 | 2/2 | 0/2 |
| -4.5 | 1.3 | 14.36 / 14.42 | 704.0 / 701.2 | 33.2 / 36.2 | 1/2 | 0/2 | 0/2 |
| 2 | 1.3 | 17.53 / 17.69 | 685.0 / 684.8 | 36.0 / 39.2 | 2/2 | 0/2 | 0/2 |

## Physical interpretation

1. Across nominal placements, movement passed at both rates only at -4.5 and -1.5 cm. Both -0.5 and zero achieved verified thirds but lost balance. At +1.5 cm, the rates disagreed on both the third step and the 18 m/s speed band. At +2 and +2.5 cm neither achieved a third at either rate. The average absolute launch difference over nine placements was 0.121 m/s.
2. The first recorded command change across lateral offsets is at 0.220 s. The inherited train7.Control reads ball position relative to the foot at that time. Similar foot speed magnitudes do not imply identical motion. First contact occurred at 0.335 to 0.337 s. First normal closing speed rose from about 13.25 m/s at -4.5 to 15.8 at +2. The box contact was near its front upper edge at -4.5 and near the same front upper corner from -1.5 through +2.5. No abrupt switch was observed around zero. All nine reached the ankle limit. Successful trials also loaded it substantially. Neither observation proves the model is anatomically correct.
3. Fixed-placement mass comparisons matched the player state and commands at all recorded samples through first impact, including foot speed and initial contact geometry. At +2 cm halving mass reduced the forward boot impulse on the ball from 7.95 / 7.82 to 4.33 / 4.23 Ns. The first right touch came 33 / 34 ms later and the foot was about 6 cm farther forward relative to the center of mass. At 0.76 s vertical COM speed changed from +0.241 / +0.217 to -0.298 / -0.298 m/s. The subsequent left support lengthened markedly, including at 50 and 200 N. In the wider 0.85 to 1.36 s window it increased from 24 / 15.75 ms to 135 / 146.875 ms. Both rates recorded four qualifying supports and survived. Both failed the 1.2 m/s lateral gate with peaks of 1.456 / 1.268 m/s. At 4 kHz chest uprightness also fell to 0.728 versus the 0.8 gate.
4. The reverse comparison is informative. Raising mass at -4.5 cm slowed launch, brought the first right landing forward in time and removed both moving finishes. The lighter ball at -4.5 also failed both moving checks. A heavier ball at +2 achieved a verified third at both rates and still fell. Mass also changes release, ball observations, turf force and subsequent feedback. Neither reducing recoil nor enforcing one landing delay is established as a solution. In particular, the observed split of vertical velocity between successful and failed nominal placements at 0.76 s is descriptive only.
5. With the ball parked far away, the player state and commands matched center through first nominal impact and feedback used the centered release clock. Both air replays lost balance near 1.43 s with yaw about 2.09 rad already at handoff. The policy can observe the displaced ball after the would-be contact, so this is not an impulse-only counterfactual. No strike or moving credit was possible. The separate vertical turf and foot impulses were more sensitive to solver rate than net launch. Avoid assigning a precise turf correction.

## Decision for review

Both rates show a repeatable change in right landing, vertical motion and subsequent weight transfer well before the handoff. The size of the fixed-position mass effect exceeds the rate discrepancy on those measures. No mechanically erroneous rule has been isolated. The air and light-ball counterexamples weaken any single landing-time or recoil prescription. The two rates support investigating preparation and contact geometry in offline 11v11 calibration. These observations cannot justify a shot-speed penalty, changed ankle stop, real ball mass change or new recovery controller.

## Evidence and audit

- [Per-rate records](diagnostic.csv), [body events](snapshots.csv), [support intervals](supports.csv), [checks](checks.txt) and [trace hashes](evidence.sha256). The trace hashes identify the raw NPZs retained locally. The files are outside this archive. Intervals in supports.csv require 10 ms. The rightTouch field uses first positive load without that requirement. The legacy support1 field instead requires a qualifying sustained load. They can differ.
- Frames use 500 Hz samples at or just before each requested time, ending at 1.798 s for the horizon sample. Final pelvis height uses the integrated 1.8 s state. Impulses use native forces through the last foot contact step, oriented onto the ball. State stores time, qpos, qvel and controls at 500 Hz plus native samples over 0.30 to 0.37 s. All recorded input and output checks are local to this lab.
