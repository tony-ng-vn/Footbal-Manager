# How long should the planner correct a step?

**Keep the 0.5 s correction window at a 120 ms horizon.** All four settings
lost the same 21 of 80 pushes, including 3 of 16 fresh pushes. Each completed
the same 25 steps. The 5 s window improved stationary endpoint tracking by
0.89 cm but took about ten times as much planner time per trial.

| Window | Falls | Swing ankle RMSE | Hold RMSE | Extra settling time | Mean total MJPC time per push |
|---|---:|---:|---:|---:|---:|
| 0.5 s | 21/80 | 13.489 cm | 18.095 cm | baseline | 213 ms |
| 1 s | 21/80 | 13.489 cm | 18.133 cm | 2 ms | 386 ms |
| 2 s | 21/80 | 13.489 cm | 17.503 cm | 42 ms | 774 ms |
| 5 s | 21/80 | 13.489 cm | 17.208 cm | 47 ms | 2,127 ms |

Settling compares the 59 paired survivors. No additional falls occurred
by 8 s. Mean RMS motor torque rose from 14.05 to 15.19 N·m across the range.

### Separate recovery experiment

After the 0.5 s cutoff, a one-time search using **2.2 s of additional
simulation per candidate** saved 27 of 29 failures. All 84 common starts
matched the first study's baseline on shared physical metrics. The extra
16 pushes test the new action on different timings, grip and impulse.

| Pushes | Falls before → after | Completed before → after | Swing ankle RMSE, both |
|---|---:|---:|---:|
| Previous 80 | 21 → 0 | 25 → 44 | 13.489 cm |
| Fresh 16 | 8 → 2 | 4 → 10 | 12.341 cm |
| All 96 | 29 → 2 | 29 → 54 | 13.298 cm |

No new falls, lost completions or delayed falls appeared. Both remaining
failures were leftward 21 N·s cases 83_55/1/21 and 83_66/1/21. Each study
also had four clean starts per setting, with zero falls and two completions.
Swing accuracy is preserved by construction. The action begins after the
450 ms swing. Mean hold error fell from 18.62 to 14.99 cm including falls.

**Keep this as an offline research benchmark.** Mean RMS motor torque
rose from 14.09 to 16.10 N·m. Mean sliding distance of the more mobile foot
rose from 3.77 to 4.49 cm. Among 27 rescues it averaged 9.87 cm, with a
15.49 cm maximum. Only 10 rescues showed a qualifying trailing-foot flight
and landing in the sampled trace. Median total time without support was
100 ms among rescues. The 29 selected responses took a median 597 ms to
choose. Next test a cheaper selection policy with explicit slide and support
checks on unseen pushes and model variation before considering real-time use.

The window sweep ran 336 trials plus 8 exact repeats in 491 s. The follow-up
ran 200 trials plus 4 exact repeats in 177 s. Both used one simulated player
and three planner threads. No gameplay controller changed.

## Local handoff

The [window trials](windows.json) and [foot search trials](search.json) are
separate studies. Each row includes the individual plan times, achieved motion
metrics, eight-second outcome and case ID. [Contact audit](contact_audit.json)
lists the extra actions. The clips compare [correction windows](windows.mp4)
and [a trailing-leg response](search.mp4) on rightward CMU 83_66. Gold shows
the requested lead ankle. Each clip starts clean, then shows a familiar
23 N·s push and a new push along the step.

Extract the evidence without changing branches, installing physics packages
or relying on the cloud machine. These commands run in an existing checkout.

```bash
git fetch origin research/experiment-c-physical-imitation
dest=$(mktemp -d)
mpc=research/human-motion/experiment-c/mpc
git archive FETCH_HEAD "$mpc/windows" "$mpc/horizons/report.py" | tar -x -C "$dest"
for study in windows search; do
  python3 "$dest/$mpc/horizons/report.py" "$dest/$mpc/windows/$study.json"
done
echo "$dest/$mpc/windows"
```

## Protocol

Keep the [MJPC setup](../README.md), 1% exploration, zero terminal balance
penalty, 120 ms prediction horizon, 12 candidates per plan, 20 ms planning
interval and identical physical limits. Change only the time for which
MJPC can add torque to the recovery controller. Use 500, 1000, 2000 or
5000 ms from the cue. The prediction also respects this cutoff. The last
plan can look beyond the five-second trial by holding the final ankle goal.
No future pushes are revealed. The same ordinary feedback remains active
after planning ends.

Measure [completion and tracking](../../README.md) on the original time
scales. Lower falls without higher mean 3D lead ankle RMSE over 450 ms or
fewer completed steps is the decision rule. Completion includes stability
at five seconds. Continue each trial to eight seconds to detect late falls.
A fall anywhere remains a failure. The extended state uses the same final
half-second stability thresholds. Raw recordings cover the first 5.4 s
including 400 ms before cue. The three-second extension is summarized
separately. The hold error after 450 ms compares the ankle to a *stationary*
endpoint and includes falls. It is not a recorded second CMU step.

Trials use both directions of two recordings. IDs are clip / direction /
case. Positive direction means left. Cases 0–16 are the 4 clean and 64
pushed starts from the [balance study](../balance/README.md). Window cases
17–18 use 19 N·s at 184 ms, grip .85. Cases 19–20 use 12 N·s at 328 ms,
grip .65. Odd numbers push along the step and even against. These 16 fresh
trials become familiar for the follow-up. The search study adds its own
16 new pushes at cases 21–22 (21 N·s, 152 ms, grip .75) and 23–24 (13 N·s,
226 ms, grip .50). Multiple cases share one body, one noise schedule and
mirrored references. These are controlled diagnostics, not a population
estimate. Every condition repeats case 17 or 21 respectively on each clip
to check exact 50 Hz frame equality.

## Why test another action?

In development, a lateral push could precede a backward fall. In one
rightward 83_55 case at 500 ms the fore-aft capture point was about 8.1 cm
behind the ankle midpoint in the feet's frame. The soles extend about
8 cm behind the ankles. Adjusting ankle pitch torque toward a pressure
target failed to save the sampled failures. Fixed torso and trailing-leg
changes could also turn a stable case into a fall. These small probes were
development observations only.

The [HRP-4 stabilizer](https://github.com/stephane-caron/lipm_walking_controller/blob/ecdb81e824273b0dc867ae26633ea742dadfb119/src/Stabilizer.cpp)
combines centre-of-mass position and velocity errors. The
[Machines in Motion reactive stepper](https://github.com/machines-in-motion/reactive_planners/blob/d6d72a71ab6d71836eb5700b81f7071fac668ec5/src/dcm_reactive_stepper.cpp)
adapts both landing time and position. Its [references](https://github.com/machines-in-motion/reactive_planners/blob/d6d72a71ab6d71836eb5700b81f7071fac668ec5/readme.md)
include Khadiv et al. on step timing and Daneshmand et al. on swing-foot dynamics.
These are design leads from source inspection. We used our own MuJoCo player
and did not install a different robot or its software stack.

### Separate follow-up at the 500 ms cutoff

[Foot search](../../foot_search.py) uses an exact copy of the current physical
state at the end of MJPC correction. Predict ordinary stance feedback for
2.2 s on the same physics. Score terminal torso tilt, pelvis speed, low
pelvis height and lead ankle drift. If this dimensionless cost exceeds 1,
compare the unchanged option to 12 trailing-leg torque proposals. In nested
order these vary delay (0 or 100 ms), knee flexion (.2 or .5 rad) and
sagittal reach (.08, .18 or .28 rad). The sign follows projected centre
of mass relative to the ankles along the feet's forward axis. Each option
uses smooth flexion and extension plus compensating hip and ankle pitch.
Target offsets become bounded torque corrections, then release. The
requested hinge trace remains the nominal feedback target. Actual motor
commands include the offsets. Lowest predicted cost wins. The search has
no access to trial labels, future states or impulse parameters.

This is a separate, long simulation search. It does not extend the MJPC
forecast or cadence. The original swing is over before this decision,
so preserving its accuracy is expected. A useful recovery must also be
judged on sliding, lead foot drift, support and cost. The contact audit
uses sampled 50 Hz sole geometry from 0.5 to 1.6 s after cue. It may miss
short airborne events. Sliding integrates tangential ground-contact speed
at 500 Hz from 0.5 to 5 s. A selected action need not produce a clean step.

## Reproduction

Use the [build prerequisites](../README.md) from the repo root. Rebuild
the native bridge to load the variable cutoff.

```bash
source cloud/env.sh  # Codex Cloud only
./research/setup.sh
node research/mocap/inspect.mjs --export
C=research/human-motion/experiment-c
P=research/.venv/bin/python
bash "$C/mpc/build.sh"
for study in windows search; do
  $P "$C/horizons.py" --"$study"
  $P "$C/check.py" --"$study"
  python3 "$C/mpc/horizons/report.py" artifacts/experiment-c/"$study"/metrics.json
  MUJOCO_GL=egl $P "$C/replay.py" --"$study"
done
$P "$C/recovery_audit.py"
```

The 50 Hz frame files remain in ignored artifacts/experiment-c/windows
and artifacts/experiment-c/search, named clip_direction_case_setting.json.
The runner checks shared baseline physics exactly. Compiler or hardware
differences may trigger that check. Linux CPU was tested. Timing measurements
include shared cloud CPU load and overlapping research runs. The physics
waits for each plan. These are not real-time guarantees.
