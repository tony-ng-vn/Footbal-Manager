# Can one player learn balance?

Start with one question. When the same simulated body receives an unfamiliar shoulder push, does learned feedback help it stay upright? A forward holding off a defender and a player planting before a shot both depend on this ability.

## Reproduce locally

From the repository root, use Python 3.12, uv and a CPU. The research environment is separate from the browser bundle. In Codex Cloud, first run `source cloud/env.sh` in Bash. Setup and maintenance already install these dependencies. The first installation needs PyPI or a populated uv cache.

```bash
./research/setup.sh
research/.venv/bin/python research/body/bench.py
research/.venv/bin/python research/body/learn.py
```

Both tracks use [one body](body/player.xml), [one simulator](body/body.py), the same gravity, torque limits, ground contacts and impulse mechanism. The benchmark models 22 independent players sequentially. Its timings exclude football decisions, inter-player collisions, ball physics, rendering and training. Keep it out of the quick game tests.

## Learning and data

1. **Balance now.** Generate experience from physics. Each rollout starts with the same stance. Compare conventional control with a learned adjustment. The controller must infer disturbance from its own state. Keep the experimenter's push schedule and the trial outcome out of the inputs. Hold back impulse magnitudes and timings. Check effort and stability alongside lean. A brief upright pose alone can hide stiff, wasteful control.
2. **Transfer next.** Freeze the learned parameters. Test on an unseen direction, footing or body size. Check whether recovery transfers to a weight shift and a planted kick. Failure here tells us more than adding hundreds of near-identical trials. Retain a new holdout if these cases become training inputs.
3. **Motion later.** For natural gait and strikes, seek rights-cleared sequences with timestamps, body dimensions, 3D joint and root motion, foot contact timing and synchronized ball positions. Ground forces are useful for checking physical plausibility. Split by athlete and session before making clips. Retarget motion to the same body. Check rights for training, commercial use and model distribution before importing anything.
4. **Team play later.** Player and ball tracking plus annotated events can inform where to run and when to press. Those observations alone cannot identify a boot's orientation or joint torques. Keep player intent separate from how the body executes it.

A larger policy is worth trying only if it beats simple feedback on unseen tasks within a measured inference budget. Profile simulation, policy inference and training separately. Accelerating the learner alone may leave CPU physics as the bottleneck.

## Compute budget

The first experiment uses the existing CPU allocation. No external compute or dataset is needed. For future pilots, [Hugging Face Jobs pricing](https://huggingface.co/docs/hub/jobs-pricing) lists an L4 at $0.80 per hour. At that example rate, 10 billed hours cost $8 and 100 cost $80. These are budget scenarios, not estimates of hours required to learn football. Prices can change. Data licences, storage and engineering are separate.

Before renting hardware, benchmark the entire training loop on a representative task. Divide target environment transitions by measured transitions per second, convert to hours and include evaluation and repeated seeds. Compare cost per successful held-out behavior. Any paid run needs a separately agreed budget.

## First CPU run

The freely moving 75 kg model has 15 body segments and 27 torque motors. The conventional controller tries to restore a standing pose. A seeded search fits four extra feedback gains mapping chest roll and roll rate to hip and ankle torques. This is a small linear policy, with no neural network or recovery step. The sensors are idealized. Segment dimensions, friction and torque limits need human calibration.

Training took 8–12 seconds on the cloud CPU for 132 simulated episodes (seed 42, 33 candidates including baseline, four trials each). Train impulses were ±12 and ±28 N·s at 0.35 seconds. Evaluation used four other magnitudes in both directions at other times. These eight experiments share one body and one starting stance. They cannot estimate real-world fall rates.

| Observation window after push | Baseline below 0.65 m pelvis height | Learned below 0.65 m |
| --- | ---: | ---: |
| 1.6 seconds | 4/8 | 2/8 |
| 5 seconds | 4/8 | 4/8 |

We added the longer follow-up after inspecting the short run, keeping training fixed. At ±31 N·s the controller delayed a fall. In the short window mean RMS torso tilt dropped from 17.57° to 12.84° while mean RMS motor torque rose from 13.18 to 16.27 N·m. Torque is an effort proxy, not a measure of metabolic cost. The next question is whether allowing a change of support can turn that extra time into a recovery step.

One benchmark on the cloud CPU took roughly 0.51–0.52 CPU seconds per simulated second of 22 independent players at 500 Hz with conventional control. Extrapolating that narrow workload gives about 46 CPU minutes per regulation match. Use this model as a research reference. A fast season engine needs a cheaper representation of movement validated against it.
