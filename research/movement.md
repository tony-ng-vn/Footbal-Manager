# One movement controller for different players

**Design proposal.** Start with the smallest model that improves the existing controller on unfamiliar bodies. Keep the same physical constraints for all comparisons. The [standing and stepping experiments](README.md) are our baselines.

## What goes into a decision?

Imagine two players have 0.4 seconds to move 40 cm to their right. A player with 80 cm legs needs to travel half a leg length. For a player with 100 cm legs it is 40%. Same request, different physical task. The network shares weights across players. Each player supplies their own observations and has their own history.

| Input | Examples |
| --- | --- |
| Body | Thigh and shin lengths, foot size, segment mass fractions, inertia, joint ranges and torque limits |
| State | Joint angles and speeds, torso lean and rotation, pelvis velocity, foot positions and sensed ground contact |
| Intent | Desired displacement or velocity in the player's frame, desired heading and available time |

Use body-relative coordinates. For leg length L, mass m and gravity g, start with distance divided by L, velocity divided by √(gL), time divided by √(L/g) and torque divided by mgL. Keep the actual strength-to-weight ratios. Scaling alone cannot explain differences in proportions, leverage or fatigue.

Start with a small feed-forward network that proposes **adjustments to joint targets**. An ordinary feedback controller converts target errors to bounded torques. The physics solver determines movement and contact. Compare to the same controller without the adjustments. A shared network does not imply a shared state, identical decisions or equal capability. Never use a player ID as a substitute for the physical measurements.

## Training, in order

1. **Preprocessing.** Convert recordings to reference poses, map them to a compatible body, inspect foot sliding, and screen for abrupt or impossible motion. This changes the data. No policy has learned anything yet. The four [pilot clips](mocap/README.md) share one converted skeleton. Their rest lengths cannot tell us the original performers' proportions.
2. **Initial movement training.** Sample a body and a short reference window. Start the simulator near that pose. Reward progress toward the requested movement, agreement with useful reference features such as relative foot paths, stable support and low slip. Penalize excess effort. This is imitation through reinforcement learning, as in [DeepMimic](https://arxiv.org/abs/1804.02717). Motion files lack the motor commands needed to train a torque policy by direct action copying. A future-pose input available only during training would require a planner or a separate deployment policy.
3. **Task training.** Mix in delayed observations, changing targets, pushes, uneven timing and different grip. Gradually give the outcome more weight while retaining some imitation examples to protect natural movement. For a recovery, allow standing still and stepping to compete. Measure the final half second as well as the first response. Add ball tasks only once balance and movement transfer. These two training phases can overlap.
4. **Distillation, if justified.** When a capable teacher exists and is too slow or uses privileged information, train a smaller student to mimic its decisions using deployment observations. Include states reached by the student and compare in closed-loop play. If the original policy fits the budget, keep it. Distillation cannot accelerate the physics solver.

## First fair experiment

- Fit a sidestep to several simulated bodies. Recompute mass distribution, inertia, support geometry and reachable targets consistently. Change proportions and strength independently within plausible ranges. Uniform rescaling alone tests scale, not body diversity.
- Compare conventional feedback, a shared policy without explicit body inputs, and the same architecture with body inputs. Reserve entire body combinations and disturbances before tuning. Keep performers and sessions together when splitting clips. With just one sidestep performer we cannot test transfer to another sidestep performer.
- Score feet planted without skating, displacement error, time to stability, falls over five seconds, effort, and inference time for a batch of 22. Report the weakest body group. Include a quiet stance so unnecessary action carries a cost.
- Keep the high-detail simulator as a reference while profiling faster game approximations. Never infer season speed from neural network latency alone.

## Why scale before learning?

A one-off CPU check used three constant-density copies of our standing player. Their proportions were identical. With a push equivalent to 21 N·s on the reference body, peak torso lean over five seconds looked like this.

| Height | Unchanged joint feedback gains | Size-adjusted gains |
| --- | ---: | ---: |
| 1.65 m | 2.86° | 3.47° |
| 1.80 m | 3.47° | 3.47° |
| 1.95 m | 4.31° | 3.47° |

For height ratio s relative to 1.80 m, geometry scaled by s, mass by s³, inertia by s⁵, torque limits by s⁴ and impulse by s^(3.5). The adjusted controller scaled stiffness by s⁴ and damping gains by s^(4.5). Time steps and push onset scaled by √s. At the stronger 28 N·s equivalent, all three adjusted controllers fell. Scaling reproduced the baseline's limitations too.

This was a dimensional consistency check with idealized strength scaling. The experiment used the conventional standing controller. Actual bodies differ in proportions and relative strength, so the next meaningful test changes those independently.
