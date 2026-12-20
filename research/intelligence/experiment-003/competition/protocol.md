# Can both players improve at the same time?

## Before looking at any outcomes

On each fresh opening, #8 chooses how long to wait before approaching the ball.
At the same instant #3 chooses how much longer to run at the observed velocity before yielding to the standard controller.
Both decisions concern the future, and both are irrevocable in this arm.
The attacker can choose all eleven existing start times from 0 to 1 second in 100 ms steps.
The defender can choose the five existing durations from 0 to 0.8 seconds in 200 ms steps.
The simulator still determines all movements, contacts and sustained control over six seconds.
Neither side sees the other decision.
Each learner gets the same six exact pass-frame features from its own opening observation.
The exercise offers no evidence about sustained pressing, deception or adaptation during one play.

The shared score is one for a first pass from #8 followed by control by #7, zero otherwise.
The attacker maximizes this score and the defender minimizes it.
Report clean receptions, defender control, attacking retention and loose balls separately because a failed reception need not be a turnover.
There is no bonus for time, contact or cooperation.

For the pilot, cross all 400 openings from 3100000 through 3100399 with all 55 pairs of actions.
Compare every constant pairing, including both players acting immediately and the 0.6 second defender from Experiment 001.
Count how often either side can improve on its best constant against a fixed opponent, how often any row beats all columns and how often any column stops all rows.
Compute an additional bound with one opening choice against an equally weighted defense mixture.
These bounds assume knowledge of the table and are never player inputs.
A learner merits fitting if either role can improve by at least two percentage points over a constant against at least one fixed opponent.
Check that both roles have such opportunities before alternating.
Use frozen, single-opponent responses as the learning control.
A practical improvement should exceed one percentage point against the relevant fixed or independent panel with a paired interval excluding zero on fresh confirmation.
Check gains against losses elsewhere, especially loss of clean receptions and increases in loose balls.

Reserve 3110000 through 3117999 for training and 3120000 through 3121999 for validation.
No confirmation starts enter this study.
Keep 100 percent of the starts and cluster repeated opponents by opening.
Lock the training schedule and comparison suite after measuring opportunity and before fitting.

## Pilot and locked fit

In 22,000 physical trials the immediate pair gave 170 receptions in 400 openings.
Against immediate defense, perfect hindsight could raise this to 179.
Against immediate attack, choosing a defense separately on each opening could cut it to 152.
Against a 0.6 second defender, starting immediately gave 359 and perfect timing gave 395.
Even the best single opening choice against an equal five-way mixture could reach only 1,521 of 2,000, compared with 1,457 immediate.
A guaranteed reception existed on 153 starts and a guaranteed stop on 230.
The other 17 had no pure guaranteed winner.
These bounds suggest a narrow, potentially stable game.
Both roles pass the opportunity check.

Use the first 4,000 training starts and the first 1,000 validation starts.
For each, collect the whole 11 by 5 score table offline using the stock simulator.
Fit an independent contextual payoff table for each role.
Compress the opening into the signed distance of the defender's boot from the passing lane at estimated ball arrival if the initial velocity holds and #8 starts now.
Use only the unopposed kick calibration from Experiment 002, initial velocity, and the observed geometry.
This explicit approximation may miss braking or slow passes.
Form 40 equally populated bins from training openings, with 100 openings per bin.
Choose the action maximizing mean reception for the attacker or minimizing it for the defender.
Break ties in favor of the earliest action.
Never condition a live decision on the actual opponent policy, duration or result.
The same method with one bin measures the best constant.
Averaging over the five or eleven constant opponents measures a non-adaptive population control.

First train the attacker against the 0.6 second defender from Experiment 001 and the defender against the immediate attacker.
Check validation against the best matched constants before introducing learning opponents.
Proceed if at least one role gains more than one percentage point and the other does not regress.
Otherwise revisit the representation on development data before competing.
For four rounds, alternate fitting the attacker to the latest defender and fitting the defender to the new attacker.
Compare this with fitting against the uniform pool of every earlier opponent starting with the fixed trainer and including the most recent fit.
Use identical input bins, openings, actions, objective and total weight per opening.
These are exact empirical responses to a finite opponent distribution, with no sampled reinforcement updates or optimizer randomness.
Keep all rounds and compare the fourth, without early stopping.
Check validation versus the original opponent, the opposite immediate policy, the earlier learned policies and the whole fixed grid.
Report action counts and changes, paired gains, and whether old abilities disappeared.
Fresh confirmation against off-grid opponents is separate.

## Follow-up after the primary validation

The primary fixed defender denied eight additional passes on 1,000 validation openings but won seven fewer balls.
The history policy lost 36 of the attacker's 895 receptions against its original 0.6 second trainer.
These are development findings.
Keep the original policies and confirmation plan frozen.

On a second 4,000 training openings from 3114000 and 1,000 validation openings from 3121000, cross two interventions.
First, count a controlled defensive turnover as minus one in the shared score, leaving loose balls and passer recovery at zero.
Both sides still optimize opposite signs of one score.
Check whether the defender can improve actual control against the immediate attacker without giving back receptions.
Second, preserve half of each update's weight for the original trainer and divide the rest equally among all learned checkpoints.
This keeps the original opponent relevant as the pool grows.
Compare with equal weights for every checkpoint including the trainer.
Check whether this protects receptions against the original trainer without losing receptions against immediate defense.
Reuse the projection, cell sizes, four rounds and tie breaking unchanged.
Count all outcomes, independent openings and paired changes.
These exploratory results will not enter confirmation or replace either frozen policy.
