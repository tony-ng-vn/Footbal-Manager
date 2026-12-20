# Does seeing a defender earlier help the passer choose when to move?

## Decision before fitting

The [previous test](results/early.json) used familiar defender reactions.
Remembering the opening rescued 29 receptions and lost 27 in 8,000 plays.
The new hypothesis is that seeing a defender change course helps more when their reaction time was absent from practice.
Use the existing [Experiment 002 drill](protocol.md), including its stationary receiver, independent ball and six-second deadline.
An unfamiliar opponent here uses the same controller with a different duration of the initial run.
This does not test new tactics or open play.

## Change one observation

At 200 ms every learned passer commits to a single approach time from 200 to 1,000 ms in 100 ms steps.
An approach can still end without a successful kick.
The current view provides six pass-frame features and the original coasting estimate.
The four additional inputs below are changes in the defender's position and velocity relative to the passing lane.

| Policy | Earlier information |
| --- | --- |
| Current | None. All four changes are zero. |
| Early | Remember the view at 0 ms. |
| Recent | Remember the view at 100 ms. |
| Backcast | Use the Early model unchanged and infer the opening from velocity at 200 ms, assuming constant motion. |

Early against Current is the primary comparison.
Recent checks whether the longer gap helps.
Backcast separates information in a real sighting from the effect of fitting a different predictor.
Also play an immediate approach, a fixed approach at 200 ms and the [frozen five-response forecast](results/policy.json) with its usual opportunities to revise.
Those three policies measure the cost of delaying or committing early and have different action opportunities.

Keep the [original fit](early.py) on all five practiced responses for each seed 101000 through 104999.
Use three 128-tree Extra Trees regressors per learned policy, with minimum leaf size 8 and seeds 17, 41 and 73.
Predict changes in reception relative to starting at 200 ms, average the predictions and break ties toward the earliest slot.
Use no later sights, opening identifiers, reaction durations or outcomes at inference.
Use only 110000 through 110799 for development checks and never select a model on a final group.
Record the source, practice data, calibration and fitted trees before opening the final starts.

## Matched trials

Use 10,000 new openings, seeds 73000000 through 73009999.
Sample one reaction per opening from each row below using the existing independent defender stream.
Use the same opening and reaction for every policy in a comparison.
Keep every play and report each row separately because they share geometry.

| Group | End of the defender's initial run in ms |
| --- | --- |
| Primary unfamiliar | 100, 300, 500, 700 |
| Additional unfamiliar | 50, 150, 250, 350, 450, 550, 650, 750 |
| Familiar reference | 0, 200, 400, 600, 800 |

Measure controlled receptions by number 7 after a pass by number 8.
Report clean receptions without a defender touch, start changes, rescues and losses on paired plays.
For Early against Current, also split by reaction duration and show the first rescue and loss in seed order.
Before 200 ms, only defenders whose initial run has already ended can have begun to change course.
Count how often a real earlier sighting changes the Early model's choice relative to Backcast in those two subsets.

Use the mean paired difference with a 95% interval of 1.96 sample standard errors and a two-sided exact sign test on discordant outcomes.
Require a positive lower bound and p below 0.05 in the primary group for evidence of improvement.
Require the same direction and criteria in the second unfamiliar group before claiming consistent transfer.
Report all other comparisons as descriptive, including clean receptions and the familiar reference.
Do not pool panels or switch the main outcome based on results.
The intervals describe openings for fixed fits and exclude retraining uncertainty.
Leave gameplay unchanged.
