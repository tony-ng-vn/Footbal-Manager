# Can the receiver follow its own touch before seeing it?

This is a follow-up diagnostic, separate from the tenfold loss test.
In the [combined vision experiment](results/combined.json), scanning raised retention by 3.16 percentage points relative to ball tracking.
But the receiver settled only 7262 of 12,000 passes within 350 ms, compared with 11,744 for tracking.
Keeping gaze and removing the pressure adjustment raised quick control to 96.97% and dropped retention to 92.91%.
These results motivate this check.
They are not fresh data for it.

The old follow-through carries forward while the available picture still shows the incoming pass.
An angled touch also deflects the ball sideways.
Can the player predict that direction using only the remembered line, incoming speed, its own body and the sensation of contact?
[Forward models in motor control](https://www.sciencedirect.com/science/article/abs/pii/S0893608096000354) motivate predicting a sensory consequence before feedback arrives.
The approximation here is an engineering hypothesis, without human calibration.

## Controlled test

Use the frozen gaze policy from training seed 127.
Keep the approach, pressure response, first contact, scoring and physical limits unchanged.
Change only the requested lateral velocity after the receiver feels contact and before a reliable image of outgoing motion.
Use the sideways displacement of the receiver's own estimated boot from its remembered incoming line, divided by the boot-to-ball contact distance.
Multiply by the estimated closing speed and reverse the sign.
This small-angle approximation predicts the sideways component of a deflection.
Use no measured outgoing velocity, impulse, true contact point or unseen position.
A post-touch adjustment must leave the timing and speed of the first impact and every pre-touch gaze decision unchanged.
Use the match motor, ankle compliance and ground model of a3c46b2 on all arms.

The primary endpoint is quick control, a receiver touch followed by control within 350 ms per attempt.
Report time to control among receptions, retention per attempt and defender intervention after the first touch.
Fail the proposal if it buys faster control at a large retention cost.
This is not a new definition of a tenfold improvement in gaze.

## Decision rule and budget

Use 1000 development starts for combined vision and 1000 for combined vision with a cutting defender from 56100000 and 56102000.
Test lateral gains of 0, 0.4, 0.7 and 1.0.
Among positive gains losing at most 0.5 points in retention on each panel relative to zero, select the most quick controls in total.
Break ties toward the smaller gain.
If none qualifies, report the failure and stop.
Validate the selected gain once on 2000 starts each under combined and ordinary vision from 56110000 and 56113000.
Require a combined quick-control gain of at least 15 points with a positive paired lower limit and at most 0.5 points of retention cost on either panel.
Keep the frozen gaze even on failures.

If validation passes, compare tracking and learned gaze with and without the prediction on 4000 fresh starts per panel from 56120000, spaced by 10000.
In order use combined, combined with a cutting defender, combined on fast passes, standard, off-centre and concealed.
Report approximate paired 95% intervals.
For the primary combined panel require a positive lower limit for quick control and a retention lower limit above minus one percentage point to recommend further tests.
Treat all other effects as exploratory.
No extra training, one low-priority CPU worker, at most 120,000 simulated plays.

## Selection

The [development comparison](results/touch-selection.json) selected 0.4.
It raised quick controls from 601 to 835 on the combined panel and 478 to 659 against the cutter.
Both retention counts were unchanged.
The larger gains of 0.7 and 1.0 gave more quick controls but lost 14 and 10 possessions respectively against the cutter, exceeding the limit of five.
Advance 0.4 alone to validation.

## Validation

The [validation](results/touch-validation.json) passed with a gain of 19.70 points in quick control on the combined panel.
The paired 95% interval was 17.79 to 21.61.
The receiver retained five additional combined passes and two additional standard passes, out of 2000 on each panel.
Keep the same 0.4 gain on the independent test.
