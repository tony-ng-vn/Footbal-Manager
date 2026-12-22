# Step or stay in Chrome

Open `/mujoco.html?policy=choice` on the local Vite server, or choose **Step or stay (experiment)** on the shoulder recovery page.
The default page still opens with [One step](browser-recovery.md).

1. Select case 8, grip 0.85 and **Step or stay**.
   Press Reset and advance five 0.1 s steps.
   The right shoulder receives one impulse at 428 ms, with 23.6 N s to the left and 7 N s backward.
   The player declines the first step request 46 ms later.
   Press Play to see the result through eight seconds after the push.
2. Change **Controller** to **One step** and press Play.
   The same push now leads to a fall.
   **Fixed stance** stays upright with that input.
3. Try case 3 to see a lateral push where stepping helps.
   Switch grip to 0.30 to compare sliding, or choose case 10 to see all three controllers fail.
   Case 0 uses a quiet start.

Changing case, grip or controller resets and pauses the simulation.
The experiment disables manual pushes so the trial contains only the selected input.
The orange arm identifies the right shoulder.
The clock counts from reset, while the request time and the five and eight second checks count from the disturbance or quiet onset.

## What the decision uses

The [browser selector](../src/body/step-choice.ts) uses the [frozen rule](../research/human-motion/trailing-pilot/step-choice/choice.py).
Every 2 ms, the existing [one-step controller](../src/body/browser-recovery.ts) refreshes whole-body center-of-mass velocity.
The selector keeps the most recent 30 samples, including standing history and the first request tick.
It receives horizontal velocity and the request flag only.
At the first request, it keeps fixed stance if the maximum absolute sideways speed is at most 0.36 m/s and minimum forward velocity is at most -0.03 m/s.
Otherwise it keeps the original recovery step, including foot draw-back.
The decision applies before motor integration on that same tick and holds for the rest of the trial.
No request leaves the original controller in place.
A declined step does not pin the feet or guarantee support.

The display counts time with **combined** sole load below 20 N from the disturbance until the first fall or eight seconds.
The two live loads come from the last solved contacts.
Low load alone cannot establish flight.
A fall means pelvis height below 0.65 m.
Stability requires pelvis height at least 0.85 m, pelvis speed at most 0.20 m/s and chest tilt at most 8 degrees throughout the last half second of each observation.
Numerically invalid trials stop separately.

## Local reproduction on December 21, 2026

The [Chrome check](../tests/step-choice-browser.mjs) used one browser worker, Chrome 159.0.8154.113 and MuJoCo WASM 4.2.0.
It compared four saved positive-side or quiet inputs at two grips against [cases.csv](../research/human-motion/trailing-pilot/step-choice/cases.csv) from the [MuJoCo 3.3.7 study](../research/human-motion/trailing-pilot/step-choice/README.md).
The model and control limits were unchanged.
Only the ground has elevated friction priority during this comparison.

| Case | First request at grip 0.85 / 0.30 | Decision | Fixed stance | One step | Step or stay |
| --- | --- | --- | --- | --- | --- |
| 8, backward diagonal | 46 / 48 ms | Stay | Stable | Fell | Stable |
| 3, lateral | 0 / 0 ms | Step | Fell | Stable | Stable |
| 10, stronger diagonal | 14 / 18 ms | Stay | Fell | Fell | Fell |
| 0, quiet | None | None | Stable | Stable | Stable |

Outcomes agreed at both horizons and both grips.
All eight comparisons matched the saved first requests, decisions, falls and outcomes.
All three integration histories matched through the first request before applying control, or throughout the quiet run.
The selector then matched its chosen reference exactly across all integration samples, including controls and per-tick costs.
The case 8 reset repeats matched exactly at both grips.
No run triggered a warning counter, clock error, nonfinite state or acceleration, bad sole contact or motor torque violation.

At grip 0.30 in case 8, the one-step player fell at 1.754 s.
Over those same ticks, the selector reduced force-weighted slip from 264.88 mm to 12.05 mm and time below 20 N combined load from 94 ms to zero.
Matched costs end at the earlier fall, while the viewer measures the current run to its own endpoint.
The selector also chose to stay on the stronger diagonal and still fell at 1.804 s on normal grip and 1.656 s on lower grip.
These are representative saved cases from one body with clean sensing and at most one impulse.
The browser check does not repeat the full study or establish transfer to repeated contact, walking or gameplay.

Run from the repository root with installed dependencies.

```sh
~/.local/bin/agent-process run --name standing-choice --ttl 45 -- nice -n 10 env GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tests/step-choice-browser.mjs
```

The test writes `browser.json`, `decision.png` and `step.png` in `artifacts/recovery/choice/`.
