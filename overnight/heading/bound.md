# Can a different turn at the withdrawal save the arrival?

This is a post-freeze arithmetic check of withdraw.json only.
It cannot change the policy or reopen selection.
Both runners are on a straight line and every step in the recorded challenge is free of collisions.
Withdrawing the target from the advancing request to x=2.5 m requires x to reach at most 3.05 m to meet the 0.55 m gate.
At each 120 Hz step the next velocity component towards decreasing x can decrease by at most 9/120 m/s, and cannot pass -6 m/s.
The original motor integrates the new velocity.
Give an idealized runner maximum braking on every step, including flight, no turn cost and the full speed budget along x.
This optimistic lower bound follows by induction on velocity and then position.
The true collision-free runner cannot be farther back at any step.
Round starting position and speed in the favorable direction by more than their saved precision.
Allow a further 1e-8 m/s per step of acceleration tolerance and 1e-8 m/s of top speed tolerance.
Compare the first possible ideal arrival from the trial state with the measured stock arrival plus one step.
Report both signs and both bearings.
A later bound means the speed and position already at the cue are sufficient for failure without any assumption about later steering.
No conclusion about a new direction choice before the cue follows from this calculation.
