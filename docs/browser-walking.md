# Walk and stop in Chrome

Open `/mujoco.html?policy=walk` on the local Vite server for the left lead, or add `&lead=right`.
The default page still opens with shoulder recovery.
Choosing **Walk and stop**, changing lead or changing grip resets and pauses the player.
Press Play or advance 0.1 s at a time.
The camera follows the pelvis along the forward axis.
Drag to orbit and use the floor ticks to judge travel in 10 cm increments.
The orange arm marks the shoulder for a manual push.

## Give a stop command

**Pause** freezes the clock.
**Stop walking** sends a single cue at the current simulation tick and leaves playback alone.
The button is available from 3.136 through 5.184 s, spanning the first and last held-out cue times.
The five **Pause at** options land exactly on the tested ticks, even if a frame or a 0.1 s step would otherwise skip them.
Other times inside the window, lower grip and pushes are exploratory.

1. Reset, keep grip at 0.85 and select **Immediate** and **5.184 s / Late transfer**.
2. Play until the clock pauses, press **Stop walking**, then play through the next 2.5 s.
3. Choose **Try other response** to run the physics again from reset, with the same lead and cue time.
   The second run uses **Load-gated** and shows both measurements.
   The comparison is available after a confirmed stop without a push.

Immediate changes the plan on the cue tick.
Load-gated waits until the arriving foot carried at least 100 N on the last completed tick and the current gait phase is within the first 80 ms of transfer.
Missing that window commits the next step.
Both responses keep the current forward step when replanning and bring the other foot alongside.
The controller receives no advance notice of the cue, even on the second run.

Travel is forward pelvis displacement from the cue to the last sample of the 2.5 s observation.
The viewer reports the onset of sustained balance only after confirming it through the end for at least 0.5 s.
Balance requires both feet at or above 100 N, pelvis speed at most 0.05 m/s, height at least 0.85 m and chest tilt at most 8 degrees.
A settled player can still have exceeded a motor limit.
The viewer reports clipped ticks separately.

### Chrome and Cloud comparison

The [stop check](../tests/walking-stop-browser.mjs) reproduced the five [held-out cue times](../research/human-motion/walking-pilot/stopping/results.json) at 0.45 m/s for both leads in Chrome 159.0.8154.112 with MuJoCo WASM 4.2.0.
The [Cloud study](../research/human-motion/walking-pilot/stopping/README.md) used MuJoCo 3.3.7 and also tested 0.30 m/s.
The browser only tests the viewer's 0.45 m/s command.
All 20 browser trials matched the corresponding Cloud outcome, torque and motion delays, and settling tick.
The test compares distance, slip and position within 0.01 mm.
It checks every MuJoCo integration state through the cue and every earlier motor command against an uninterrupted walk for each lead.
The repeated late load-gated trials matched exactly after reset.

| Cue (s) | Immediate travel (m) | Load-gated travel (m) | Immediate balance (s) | Load-gated balance (s) | Wait to replan (s) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 3.136 | 0.384630 | 0.384936 | 1.784 | 1.782 | 0.540 |
| 3.684 | 0.169427 | 0.169427 | 1.234 | 1.234 | 0.000 |
| 4.078 | 0.324952 | 0.325286 | 1.562 | 1.560 | 0.318 |
| 5.006 | 0.241421 | 0.241848 | 1.354 | 1.352 | 0.110 |
| 5.184 | 0.128575 | 0.450468 | 1.174 | 1.894 | 0.652 |

Both leads gave the same rounded forward measurements.
All ten load-gated trials and eight immediate trials passed the [study criteria](../research/human-motion/walking-pilot/stopping/stop.py).
At 5.184 s the lead foot already carried 720.5 N and the opposite foot 21.0 N, but the transfer was 104 ms old.
Immediate replanning clipped the lead ankle pitch motor for four ticks on either lead.
Waiting until the opposite foot carried 102.6 N avoided clipping at a cost of 0.321894 m farther travel and 0.720 s longer to settle.
An uninterrupted walk advanced 1.091202 m over the same window.
No player fell, lost all support or used another body part for support.
The mirrored leads share one body, flat ground and ideal state feedback.
These results do not establish emergency stopping ability.

## What moves the body

The [browser controller](../src/body/browser-walking.ts) ports the [Cloud pilot](../research/human-motion/walking-pilot/pilot.py) to the same [free-standing body](../research/body/player.xml).
Each 2 ms step uses current body state and Jacobians to track planned centre of mass, pelvis, upper body and ankle targets.
It subtracts the estimated support wrench from inverse dynamics and sends only bounded hinge torques to the 27 motors.
MuJoCo computes the actual contacts and free pelvis motion.
Only the optional manual impulse changes velocity directly.
The measurements in [metrics.json](../research/human-motion/walking-pilot/metrics.json) are comparison data for the test.
The viewer never reads them.

The 0.45 m/s command sets step length.
The first swing is scheduled at 1.6 s.
Without a manual cue, at 5.8 s the targets switch from continuing forward to bringing the trailing foot alongside the other foot.
The schedule does not adapt to pushes.
The scheduled trial pauses on a fall, numerical failure or completion at 8.3 s.
Stable requires pelvis height of at least 0.85 m, speed at most 0.2 m/s and chest tilt at most 8 degrees throughout the final half second.
A pelvis height below 0.65 m ends the trial as a fall.
The viewer displays instantaneous pelvis speed in three dimensions.
Load, tilt, geometry and contact slip describe the last solved step and can trail the integrated pelvis by 2 ms.
The slip display hides feet below 20 N, while the pilot comparison integrates all positive loads.

## Local comparison on December 21, 2026

At base `f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989` with local experiment files, change the runtime and keep the starts, lead, body, grip 0.85 and command paired.
The [Python environment](../research/requirements.txt) pins MuJoCo 3.3.7.
The saved Cloud rows do not record their runtime version.
The local run used Chrome 159.0.8154.112, software WebGL and MuJoCo WASM 4.2.0.
The test verifies the body hash and runs one browser worker, both leads and a reset repeat of each.
It checks for alternating loaded landings, forward travel, sustained support and a stable stop against both Cloud fresh rows.
These are reproduction cases, with no new validation population.

| Measurement | Cloud left | Chrome left | Cloud right | Chrome right |
| --- | ---: | ---: | ---: | ---: |
| Last pre-integration sample (s) | 8.298 | 8.298 | 8.298 | 8.298 |
| Forward displacement (m) | 1.935060 | 1.935060 | 1.935060 | 1.935060 |
| Final lateral position (mm) | -1.787 | -1.787 | 1.787 | 1.787 |
| Mean forward speed from 1.6 to 5.8 s (m/s) | 0.409742 | 0.409742 | 0.409742 | 0.409742 |
| Alternating forward landings | 6 | 6 | 6 | 6 |
| Cumulative left / right slip (mm) | 7.063 / 8.515 | 7.063 / 8.515 | 8.515 / 7.063 | 8.515 / 7.063 |
| Combined sole load below 1 N (ms) | 0 | 0 | 0 | 0 |
| Advance after stop request (m) | 0.198725 | 0.198726 | 0.198725 | 0.198726 |
| Minimum load on either foot in last 0.5 s (N) | 365.936 | 365.936 | 365.936 | 365.936 |
| Peak pelvis speed in last 0.5 s (m/s) | 0.005433 | 0.005433 | 0.005433 | 0.005433 |

All seven landing times matched, including the closing step at 6.546 s.
The closing foot did not pass the supporting foot by 3 cm, so it did not count as a seventh forward step.
The browser differed from the rounded Cloud stopping distance by less than one micrometre and from the sustained landing loads by less than 0.002 N.
Neither unpushed run clipped a motor command, loaded a non-sole ground contact or fell.
Both resets reproduced the recorded metrics and final positions and velocities exactly.

A 30 N s push to the left at 2.0 s with the right foot swinging caused a fall by 2.258 s.
Resetting and running again without the push restored a stable stop.
The same impulse at rest still produced a fall under Fixed stance and a stable result under One step.
These checks establish a scheduled walk on a flat floor with ideal state feedback.
They leave lower grip, adaptive foot placement, other commands, hardware performance and match transfer unverified.

## Reproduce locally

Use installed dependencies from the repository root.
The [walking check](../tests/walking-browser.mjs) uses the existing browser harness and closes its temporary server.
It writes `browser.json`, `walking.png` and `stopped.png` under `artifacts/walking/`.
The command comparison writes `stopping.json` and `stop-comparison.png` alongside them.

```sh
~/.local/bin/agent-process run --name walking-cues --ttl 40 -- nice -n 10 env GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tests/walking-stop-browser.mjs
~/.local/bin/agent-process run --name chrome-walking --ttl 50 -- nice -n 10 env GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tests/walking-browser.mjs
~/.local/bin/agent-process run --name walking-types --ttl 35 -- nice -n 10 node_modules/.bin/tsc --noEmit
~/.local/bin/agent-process run --name walking-regression --ttl 25 -- nice -n 10 node --test --test-concurrency=1 tests/movement-lab.test.ts tests/body.test.ts
```
