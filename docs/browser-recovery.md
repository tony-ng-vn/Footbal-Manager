# One shoulder push in Chrome

This is a local experiment on the 75 kg player in [player.xml](../research/body/player.xml).
Open /mujoco.html from the local Vite server, choose One step, reset, push at 30 N s, then play for five simulated seconds.
Repeat with Fixed stance.
Changing grip or policy resets and pauses the body.
The orange arm identifies the right shoulder, and directions are the player's own.
Each push starts another measurement window, but the controller can only attempt one step per reset.

For a single saved push with identical inputs across controllers, see [Step or stay](browser-step-choice.md).
That experiment uses separate grip settings, a combined sole load threshold and an eight-second observation.

## What changed

[Browser control](../src/body/browser-recovery.ts) ports [the offline policy](../research/body/recovery.py).
The capture point crossing an ankle triggers hip, knee and ankle targets.
Both policies use the same 27 torque limits and 2 ms integration.
Only the external impulse changes velocity directly.
No position corrections, planted-foot constraints or outcome labels drive the player.

The viewer reports the requested leg separately from the measured load.
For this elliptic friction model, each ground-sole contact supplies a normal constraint force and two tangential velocity components.
Sum normal force per foot and average tangential speed weighted by normal force.
Integrate that speed only while the foot carries at least 20 N and before the first fall.
This measures cumulative local slip in metres, not travel of the foot centre.
A reload requires at least 40 consecutive ms below 20 N followed by renewed load.
Both soles below threshold does not establish literal flight.
Load and tilt use the last solved tick and may trail the displayed pelvis position by 2 ms.

## Paired results on December 21, 2026

The question was whether one step saves more fixed-stance failures than it loses successes.
Require identical post-impulse positions and velocities, stable quiet stance, and repeatable resets.
Use the [offline evaluation](../research/body/evaluate.py) definition.
Pelvis height below 0.65 m at any time is a fall.
Stability also requires chest tilt at most 8 degrees, pelvis height at least 0.85 m and pelvis speed at most 0.20 m/s throughout the last half second of five seconds.

The browser matched the offline classifications for both signs of 24.5, 29.5, 33.5, 35.5 and 40.5 N s.
At 29.5 N s the step peaked at 10.0 degrees with 14.1 N m RMS motor torque.
At 24.5 N s stepping increased peak tilt from 4.2 to 12.9 degrees.
On 18 separate development pushes a 1 cm wider trigger still stepped every time and often increased slip.
Discard that variant and retain the original policy.
No tuned variant advanced to validation.

After freezing, test six new lateral and forward impulse pairs in both lateral directions at each grip.
Exact vectors and onset times are in [the Chrome check](../tests/mujoco-browser.mjs).
These cases are now regression data.

| Sliding friction | Fixed stable | One step stable | Rescues | Lost successes |
| --- | ---: | ---: | ---: | ---: |
| 0.85 | 4/12 | 10/12 | 6 | 0 |
| 0.40 | 4/12 | 9/12 | 5 | 0 |

Both policies stayed stable without a push at both grips.
The repeated -29.5 N s pair matched exactly.
Every rescue finished with over 300 N on each sole.
At +38.3 N s the two feet accumulated about 11 cm of combined slip on normal grip and 29 cm on lower grip.
Time with both soles below 20 N rose from 66 to 190 ms.
All four backward diagonals failed and the forward diagonal toward the left failed on lower grip.
These mirrored trials share one body and stance, so they cannot establish real football fall rates.
Next test fore-aft foot placement from observed velocity on new diagonals, keeping slip, unsupported time and effort alongside stability.

## Reproduce from the repository root

Use installed dependencies and Chrome with software WebGL.
The browser helper starts and closes its own temporary local Vite server.

```sh
./research/setup.sh
research/.venv/bin/python research/body/evaluate.py
npx tsc --noEmit
~/.local/bin/agent-process run --name browser-recovery --ttl 150 -- env GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tests/mujoco-browser.mjs
```

The test writes per-trial results to artifacts/recovery/browser.json and screenshots to artifacts/recovery and artifacts/movement.
This check does not measure hardware rendering performance, player collisions or match integration.

## Follow-up on fore-aft placement

Keep the original lateral step.
The experimental swing correction did not improve stability on validation or on the fresh comparison.
It is available only through the research check.

At friction 0.85 with a +32.3 lateral and -8.1 forward N s impulse at 0.712 s, the lead ankle reached x = 31.1 cm at 0.30 s after impact.
The centre of mass was at x = 1.6 cm.
By 0.35 s the other foot carried zero load and centre-of-mass velocity was -0.126 m/s.
With the same lateral impulse alone the ankle was at 8.5 cm at 0.30 s and the player recovered.
This suggested excessive reach as a contributor.
It does not isolate the effect of shoulder rotation or support timing.

During the first 320 ms of a step, use the last solved swing-foot load below 20 N to permit an adjustment.
Project the centre of mass forward by current velocity times the square root of height over gravity magnitude.
Correct the ankle's excess distance from that projection through opposite hip and ankle pitch targets, capped at 0.25 rad.
Filter the request over 30 ms and relax over 90 ms when inactive.
No impulse labels, future contacts or changes to physics enter the controller.
The correction reduced the example ankle position to 25.8 cm, still followed by a fall.

The predeclared gate required more rescues than lost successes, no increase in falls and no more than 10 percent higher mean combined slip or unsupported time on shared stable cases.
Use the same five-second scoring as above.
Twelve development pushes compared gains of 0.5, 1 and 1.5 rad/m.
An 8 cm tolerance rescued one low-grip forward diagonal without losses at each gain.
A 2.5 cm tolerance also lost one success at each gain.
Freeze 8 cm and 1.5 rad/m for the lowest shared slip among the qualifying settings.

| Set | Original falls | Candidate falls | Rescues | Lost successes | Mean slip, original / candidate | Mean unsupported, original / candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Validation, grip 0.65 | 2/6 | 2/6 | 0 | 0 | 16.00 / 15.96 cm | 51.5 / 53.0 ms |
| Fresh, grips 0.85 and 0.45 | 12/24 | 12/24 | 0 | 0 | 12.55 / 12.53 cm | 34.0 / 32.2 ms |

The fresh set included 12 backward diagonals, of which 10 failed under each controller.
Both policies matched exactly on unpushed controls and on replay of the first disturbed pair for each evaluation set.
The small slip and time differences on shared successes do not justify adopting the correction.
Next inspect how trunk pitch and transfer of load to the leading foot interact before changing placement again.

Run these stages sequentially from the repository root.
All previously inspected cases are now regression evidence.

```sh
for stage in trace dev dev-narrow validate final
do
  ~/.local/bin/agent-process run --name recovery-placement --ttl 120 -- nice -n 10 env GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tests/mujoco-browser.mjs "$stage" || break
done
```

The files in artifacts/recovery/placement include the sampled traces, paired starts, per-foot load and slip summaries and outcomes.
