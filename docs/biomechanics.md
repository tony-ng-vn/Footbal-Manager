# Whole-body movement

Use one linked body for striking, shielding and duels. Model both feet, legs, pelvis, trunk, head and arms with segment masses, joint limits and bounded muscle torques. Track centre of mass, its velocity and whole-body angular momentum. Resolve each foot’s ground contact, friction and support. Ground forces and external contacts change momentum. Recovery can involve a step, arm swing or trunk rotation.

Keep three stages inspectable. The player chooses a target and judges whether to adjust, continue or abandon the strike using perceived threats, commitment and time remaining. A controller attempts the movement within physical limits. The solver determines the actual motion and collision response. A bump carries no preset accuracy penalty.

## Baseline before kicking

[Two controllers share one physics model](../research/README.md). The current experiment covers a stationary player with both feet initially planted. Evaluate both immediate stability and eventual recovery. The moving-ball comparison below is a future target.

## First striking comparison

Replay the same approach to a moving ball with identical intent, initial state and seed. Compare an unperturbed run with the same lateral shoulder impulse applied just before planting or midway through the swing. Use the unperturbed run’s timing so an aborted kick still has a defined trial.

Sweep the boot against the moving ball between steps. At first contact, use the achieved contact point, surface normal and relative velocity to resolve impact. Record misses and cancellations separately. Log support changes, balance recovery time, chosen adjustments, boot pose, ball speed, direction and spin.

Use the existing strike rig to check isolated impacts under matched assumptions. It cannot validate human balance or joint loading. Measure CPU time per player and across 22 players before selecting substeps. Refine integration near contact and check convergence.
