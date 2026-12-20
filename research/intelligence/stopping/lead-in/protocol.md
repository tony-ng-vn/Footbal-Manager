# Can a previous position help when the player can move immediately?

The [fixed-time comparison](../results/early-transfer/README.md) gave both passers exact current velocity.
It also withheld the first two starts.
Here the player may begin immediately and the two main policies see only positions.
The question is whether a remembered position supplies useful motion information for a football decision.

## Development check on existing openings

First count opportunities to revise the existing [five-response forecast](../results/policy.json) at 100 ms and 200 ms on 110000 through 110799.
An open choice requires that the reader has not started earlier.
Check whether the defender's observed velocity has changed since the opening, then whether any remaining legal start can change reception or clean reception.
This is a hindsight diagnostic on development data.
It defines neither the new sample nor the training labels.

## First available start

Simulate a neutral 200 ms lead-in using the existing 2v1 controller and contact model.
The passer holds, the receiver stays available and the defender continues a run.
Record the passer's views at -200, -100 and 0 ms relative to the first available action.
No player may touch the ball before this decision.
Give every policy the same complete release state and a new six-second clock.
This is a separate task with its own starting geometry.
It does not estimate the advantage of delaying a pass to look around.

Round the defender's signed coordinates in the passing lane to the nearest 10 cm before differencing, using ties to even.
Use the same reflection for the entire history, based on the current side.
This is an experimental measurement resolution, not a claim about human vision.
Keep the current pass length and approach distance.
The four policies use identical input dimensions and the [existing crossing estimate](../forecast.py) computed from the allowed motion cue.

| Policy | Cue at the first decision |
| --- | --- |
| Position | Current position only, with velocity inputs set to zero. |
| Early | Estimate mean velocity from the positions at -200 and 0 ms. |
| Recent | Estimate mean velocity from the positions at -100 and 0 ms. |
| Velocity | Current position and exact current velocity. |

All four choose one of eleven approach times from 0 through 1,000 ms.
They get no subsequent information, outcome labels, seeds, reaction durations or opponent instructions.
Use the same 128-tree Extra Trees recipe with minimum leaf size eight and three seeds 17, 41 and 73.
One training example is a complete opening.
The target at each slot is mean reception gain over starting immediately across the five practiced reactions.
Average the three predictions and choose the earliest maximum.
Also play an immediate approach, a fixed 100 ms delay and the existing forecast with its exact velocities and normal revisions.
The forecast is a practical reference with different information.

## Splits and controls

| Use | Inclusive seeds | Count |
| --- | --- | ---: |
| Physical checks and runtime | 74000000-74000199 | 200 |
| Practice | 74010000-74013999 | 4,000 |
| Development and sensor checks | 74020000-74020799 | 800 |
| Validation | 74030000-74031999 | 2,000 |
| Confirmation | 74040000-74059999 | 20,000 |

Use every practice opening against all five practiced runs.
On development starts, check that two exact positions recover the velocity of a coasting defender.
Measure sensor error with 5, 10 and 20 cm resolution without selecting a new precision.
Lock the source, inputs, fit and decision rule before validation.
Proceed to confirmation only if the physical replay checks pass, all choices are legal, and the two main policies differ on at least one validation reception.
No tuning on validation or confirmation.
Run locally with one CPU thread per active worker and a 30 minute limit per phase.

Use the same opening and seeded defender quantile for every policy within each group.
Keep all openings, including those on which every timing fails.
The first three groups use the same release state and initial run durations measured from release.

| Group | Initial run duration after release |
| --- | --- |
| Primary unfamiliar | 100, 300, 500 or 700 ms |
| Second unfamiliar | 50, 150, 250, 350, 450, 550, 650 or 750 ms |
| Familiar reference | 0, 200, 400, 600 or 800 ms |

As a separate stress test, end the initial run 200, 150, 100 or 50 ms before release and let the ordinary screening controller continue.
This changes release geometry as well as the reliability of the motion estimate.
Each group uses the same seed range and must be reported separately.

## Decision

The primary comparison is Early against Position for controlled reception by number 7 following a pass by number 8.
Count paired rescues and losses, changed starts, delayed starts and outcomes against an immediate pass.
Also report clean receptions without a defender touch and receptions secured within two seconds of the kick.
Use a paired 95% interval of 1.96 sample standard errors and a two-sided exact sign test on disagreements.
Require a positive lower bound and p below 0.05 in the primary group.
Require both again in the second unfamiliar group for a consistent advantage.
Other comparisons are descriptive.
Report whether Early also outperforms starting immediately and where the decision loses clean passes.
Do not promote a method to gameplay based on this drill.
