# How long does a seeded match stay comparable?

The shared ground path changed the first event position by about 41 nanometres on match 83167, then the players separated by metres.
Does this indicate a unique failure of that solver change, or general sensitivity to an earlier state?
The old full fixtures cannot answer that distinction.

## Fixed test

Use only the reviewed simulation on one common input.
Use the six original starts as development and lock before using 9877000 through 9877011 with the original fixture, with the ends reversed, and with plans exchanged.
Keep these three groups separate, including inconclusive pairs.
After a pass strike first leaves any boot, wait for an unobstructed ball more than 1 m from every boot, with speed at least 2 m/s, on a live boundary between decisions.
Apply a single controlled input change to the ball position in a copy of the ongoing trial, sideways relative to its horizontal motion.
Keep the exact same velocity, spin, pose, decisions and recording on both runs until that time.
This is an externally perturbed initial condition for the remaining play solely to test sensitivity.
It is not a proposed gameplay rule or a way of awarding contact.

Compare 41 nanometres to the left and to the right, a 10 micrometre change and a 1 mm change to the left.
Repeat the same unperturbed trial through the same observer with a zero displacement.
Run a recording-only control that changes a copied frame without affecting the world.
Check one exact nonzero repeat.
Match the unmodified event prefix to its saved record on original starts.
Include a challenge under the actual shared turf path if feasible after these checks.

Retain the earliest separate request target over 1 cm, changed action label, actor displacement over 1 cm and 1 m, and ball displacement over 1 cm and 1 m.
Check if any touch or strike identity, kind or declared action changes by the first 12 s after input.
Compare the ordered event sequence through that instant with no missing same-time boundary assumption.
A last unmatched event within a frame of the end is censored unless identities already disagreed.
No frame time is the same thing as a substep time.
Log how often equality returns for the rest of the complete recorded interval.
Keep shorter or missing opportunities distinct and report unresolved cases.
No performance criterion presumes growth, monotonicity or agreement between seeds.
Intervene once per branch.
A one-metre separation indicates a different situation for comparison.
It cannot be read as a score for better football or an argument that a repeat is nondeterministic.
The appropriate control for a decision is equal history through the decision tick.

## Additional diagnosis before the reserved comparison

The first six runs revealed a switch between the two tolerances in an otherwise identical support action.
See [the exact expression](EDGE-CASE.md).
Test whether the same comparison explains the first requested displacement over 1 cm in new openings.
Do not limit reporting to the cases with a switch.
Use the exact same initial intervention and first-target screen.
Classify the first pair as this rounding mechanism only if both request support, both have the same raw front depth and own depth within each branch, nonnegative unclipped room compressed by that depth, no additional role displacement, and opposite results of the strict comparison.
Bound the inspection residual at 1e-12 m, report the observed residual and audit the equality with exact arithmetic on the recorded inputs.
The inspection band is for identifying the evidence, not a recommended decision rule.
Report the observed jump and count changes larger than 1 cm from other mechanisms.
Check both signs separately.
A structural fix should not cause the same switch from this calculation.
Other future event differences do not have to vanish.
Keep the test inputs private from the implementation session.
