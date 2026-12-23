# What the motor must explain

Question: can one change to physical execution reduce abrupt reversals without taking away fast, intentional turns or successful first touches?
Use the unchanged autonomous motor as control.
Evaluate the same intent tape first, then closed-loop football on held-out starts.
Reject a smoother result if it only delays action, holds the feet in place, shifts error into the next step or degrades contact.
This is a mechanics review and proposed contract, not an experimental result.

## Forces, steps and real observations

The mass-weighted center of mass (COM) moves according to the net external force.
The pelvis is an observable proxy whose error varies with the trunk, arms and swing leg.
The center of pressure (COP) locates the resultant normal load under the ground contacts.
Two feet can share load while the combined COP lies between them.
A low shoe alone does not establish load, and COP is undefined in flight.
The ground can supply horizontal impulse only while loaded.
A simple no-slip bound for each foot is norm(tangential force) <= friction coefficient * normal force.
Vertical load varies substantially across the stride.
A fixed acceleration budget is a cheaper approximation and should not be counted a second time as friction.

External torques about the COM change total angular momentum.
The ground reaction applied off-center, free moment at the shoe, a shoulder challenge and the ball can contribute.
Internal rotations redistribute momentum between segments even in flight.
Body yaw is not whole-body angular momentum, and the direction of gaze need not equal either body facing or travel.
[Arm swing experiments](https://pubmed.ncbi.nlm.nih.gov/19181900/) linked altered arm inertia to changes in head yaw and relative shoulder and pelvis timing.
Use pelvis and chest counterrotation from the capture, with bounded neck motion for the observed gaze.
A cosmetic arm swing cannot stabilize the headless model.

- **Start and stride.** [Force-plate gait starts](https://pubmed.ncbi.nlm.nih.gov/28651215/) show preparatory load and pressure shifts that vary between trials.
  A step can begin with unloading before the foot moves.
  Walking typically transfers weight through double support, running can include flight, and steady forward speed is step length times steps per second.
  A stride spans two steps.
  [Sprint force measurements](https://pubmed.ncbi.nlm.nih.gov/11053354/) caution against simply speeding up leg playback to model faster runners.
- **Turn and brake.** [Measured 180-degree turns](https://pubmed.ncbi.nlm.nih.gov/33377421/) motivate measuring braking across several contacts rather than only at the pivot.
  For a smooth planar path at speed v, normal acceleration is v squared divided by turn radius.
  Under an isotropic acceleration limit A, braking with magnitude b leaves at most sqrt(A squared - b squared) for turning.
  With continuous support, A = 9 m/s^2 and zero braking, a 6 m/s runner needs at least 4 m of radius, versus 1 m at 3 m/s.
  These are model bounds, not observed athlete limits.
  [Curved sprint trials](https://pubmed.ncbi.nlm.nih.gov/17337710/) motivate checking inside and outside legs separately.
  The radius formula does not limit an almost stationary pivot.
- **Receive, carry, strike.** [Running reception research](https://doi.org/10.1016/j.footst.2026.100071) associates the incoming foot approach and posture with time to the next pass.
  Judge a touch by relative normal velocity, exit location and next reachable action.
  A dribble must allow free ball travel between contacts.
  [Kicking under varied approach speeds](https://pubmed.ncbi.nlm.nih.gov/34034623/) shows support-leg regulation of deceleration alongside pelvis and swing-leg momentum.
  Budget time for a swing to build speed and dissipate it even on a miss.
  [Turning with a ball](https://pubmed.ncbi.nlm.nih.gov/27111261/) also involves trunk, hip and arm coordination.
  These are task-specific studies, not universal posture targets.
- **Recover.** A useful diagnostic for inverted-pendulum motion is projected COM position plus horizontal velocity times sqrt(effective height / gravity).
  [Hof et al.](https://pubmed.ncbi.nlm.nih.gov/15519333/) and [Pratt and Tedrake](https://groups.csail.mit.edu/robotics-center/public_papers/Pratt05.pdf) motivate comparing this point with current support and reachable future placements.
  Do not require it inside the sole during a sprint, kick or deliberate forward fall.
  [Pelvis perturbation experiments](https://pubmed.ncbi.nlm.nih.gov/29868570/) show that the adjustment available in the current step shrinks near landing.
  Re-plan the following step when the current one cannot move far enough.
  The local [step-or-stay study](../../docs/browser-step-choice.md) includes cases where stepping made recovery worse.

## Minimum useful state and causal tests

At this checkout [11v11](../../src/eleven/match.ts) shares the [motor](../../src/small-match/movement.ts) with the small match.
At 120 Hz it limits the vector velocity change to 9 m/s^2 of self-acceleration under the prior support flag, coasts without that flag, resolves body constraints and advances phase by distance.
A pair impulse or post can change velocity without a plant.
The model already limits path curvature through velocity.
Facing is a separate capped rotation with no rate history.
At a 0.4 m offset, a 6 rad/s yaw contributes approximately 2.4 m/s of tangential sweep.
Reversing that rate in one substep changes the sweep by nearly 4.8 m/s even when stationary.
[Contact resolution](../../src/small-match/rules/contact.ts) uses that sweep for passive velocity but a separate achieved swing along facing for powered response.
Changing yaw changes alignment, contact and future decisions.

1. Keep a single motor owner for achieved position, velocity, facing, physical phase, support and swing.
   Test bounded yaw-rate change with braking distance in angle, retaining the present speed cap.
   Persist any rate across checkpoints and period boundaries according to motor lifetime.
   Compare against unchanged and instantaneous-stop controls with sustained, interrupted and alternating directions.
   Measure request reversals separately from achieved reversals, settling time, overshoot, rolling-ball touches and aborted preparations.
   [An earlier slew trial](../contact/turn-transfer.md) improved peak velocity changes while increasing rolling extra touches from 22 to 46 on a different experimental motor.
2. Before adding dynamics, log which foot could reach each impact given the support hint, free time, pelvis pose and foot orientation.
   The distance from hip to ankle must fall between the absolute difference and sum of thigh and shin lengths, with a smaller feasible set after knee, hip, ankle, speed and balance limits.
   Track a material point on the loaded sole and allow heel-to-toe roll.
   [Existing anchors](../contact/support.md) allowed 144 mm of ankle travel without changing the anchor.
   A phase sign change in playback alone cannot establish a physical support change.
3. If contact disagreement persists, prototype a rolling one-step plan for each foot with support interval, world anchor, next placement and available swing time.
   Keep continuous cycle progress and anatomical identity separate from local travel direction.
   Classify neither, one or both feet as supporting.
   Predict from the current perceived ball, achievable acceleration and turn, then compare both feet and a later arrival.
   When reach or swing time runs out, the motor can step again, continue the recovery or make a slower contact with its achieved velocity.
   Let the actual sweep decide whether it connects.
   Do not add an accuracy penalty for the same disturbance.
   Record whichever side and timing the motor actually used, including failures.
4. Share leg lengths, reach, mass and strength limits between feasibility and execution where available.
   Normalize distance by leg length L and velocity by sqrt(g L) for comparisons, retaining strength-to-weight and segment proportions separately.
   [Local synthetic scaling](../movement.md) reproduced failures as well as successes.
   The current common rig and equal-mass motor cannot identify player-specific loads from a kit change.

## Alternatives for 22 players

These are engineering expectations to test, not timings.
For every candidate compare held-out contact and visual quality at equal command latency, changed body or approach, CPU per simulated second, peak memory, frame spikes, deterministic replay and implementation cost.

| Approach | Best use | Failure mode or cost |
| --- | --- | --- |
| A. Procedural motor | Cheap, inspectable rate and reach experiments with existing replay | A smooth turn can still sweep an impossible boot. |
| B. Shared support state | Record achieved side and anchor once for execution and display | Requires recording changes and versioned playback if serialized. |
| C. Step planning | Bounded candidates for both feet and later arrival, individualized by reach | Early commitment can hurt reaction, so interrupt and re-evaluate under perturbation. |
| D. Motion matching | Pose continuity and matching the achieved path to human examples | A database gap can produce a plausible wrong step. Pose selection cannot confer an impulse. |
| E. Learned movement | Fit relationships across bodies, poses and short trajectories offline | Needs aligned training data and unseen-player tests. A neural predictor has no automatic feasibility guarantee. |
| F. Physical control | Use the existing [MuJoCo body](../README.md) to test grip, torque and recovery | Full contact solving and training need separate 22-player and headless measurements. |
| G. Hybrid | Test A first, then B and C independently before allowing D to consume their shared result | Combining them immediately makes attribution and replay debugging harder. |

[Ubisoft's learned motion matching](https://static-wordpress.ubisoft.com/montreal.ubisoft.com/wp-content/uploads/2020/07/09154101/Learned_Motion_Matching.pdf) offers an animation representation tradeoff, not a football contact solver.
A shared planner should earn its complexity on at least two tasks, such as a pressured first touch and an interrupted shot, before introducing a learned approximation.
