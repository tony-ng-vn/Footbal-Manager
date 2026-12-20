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

## Independent result

The [test](results/touch.json) passed the combined-panel criteria.
In 4000 paired attempts, 883 passes became quick controls and 85 stopped being quick controls.
The difference was 19.95 percentage points, with a paired 95% interval from 18.56 to 21.34.
Possession improved on 62 and worsened on 45.
The net difference of 0.425 points has an interval from -0.08 to 0.93.
This rules out the prespecified one-point loss here and leaves a small gain or loss plausible.

| Condition | Quick before | Quick after | Kept before | Kept after | Mean control time before and after | Defender touched before and after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Combined vision | 2449 | 3247 | 3877 | 3894 | 340 / 281 ms | 31 / 25 |
| Combined and cutting | 2020 | 2759 | 3598 | 3628 | 380 / 316 ms | 265 / 274 |
| Combined and fast | 1676 | 2329 | 3478 | 3657 | 426 / 373 ms | 45 / 45 |
| Standard | 3835 | 3941 | 3955 | 3954 | 252 / 237 ms | 37 / 37 |
| Off centre | 3074 | 3331 | 3737 | 3807 | 285 / 268 ms | 73 / 72 |
| Concealed | 2640 | 2821 | 3411 | 3486 | 305 / 286 ms | 87 / 85 |

Each row has 4000 fresh matched openings.
Control times are descriptive means from first touch among successful receptions in each arm.
The last column counts openings where the defender touched the ball within 600 ms after the receiver's first contact.
A defender touch can be followed by recovery.
With a cutting defender under combined limits, faster control came with nine more interventions, even as retention rose by 30.
The unchanged command sequence and first-impact checks passed in every pair.

There is still a tradeoff.
Under combined limits, the new follow-through and tracking together settled 3926 passes quickly and retained 3763.
With learned gaze and the same follow-through those counts were 3247 and 3894.
For combined fast passes, tracking with the adjustment retained 3690 versus 3657 with gaze.
No model received an extra observation or a reward for scanning.
Include early control, danger after touch and retention as separate criteria when testing this response in a larger match.

## Watch the follow-through

Open the [offline replay](../viewer.html#touch) and choose **First touch**.
The three examples are from validation, separate from the 4000 primary starts.
In **Move with the rebound**, compare the two yellow movement targets at contact, then step ahead by 100 ms.
Both players deflect the ball at 2.25 m/s.
At **End**, the player who adjusted sideways took 264 ms to control it and the other took 597 ms.
Both kept possession.
The next example shows why timing alone is insufficient.
The player who reached control sooner lost possession.
Use the third example to see a difference in retention with identical time to control.
Selecting a tracking comparison also changes gaze before contact.

Run `bash research/receiver-scanning/anticipation/touch.sh` after the [setup](README.md#reproduce).
The script verifies selection, validation and the six final panels byte for byte.
The primary comparison above remains frozen and separate from the earlier receiver results.
