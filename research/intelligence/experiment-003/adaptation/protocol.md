# Does changing an intention while moving add anything?

## Opportunity check before training

Start the approach immediately on seeds 3500000 through 3500199 against each of the five stock prior runs.
Test all pairs of initial and subsequent commands.
The passer can keep the usual 9 m/s swing, ask for 8 or 10 m/s, or shift the approach line by 0.04 radians to either side.
Express turns relative to the defender's initial side.
There is no rule about which action is preferable.
Use 100 ms of motor lag, 10 m/s of swing change per second and existing movement, turning and contact limits.
Repeat for revision cues 100 and 250 ms after the approach begins.
Give credit only for the standard sustained reception.
Use first contact to end the control window even if the strike fails.

Compare four privileged bounds with the actual default on exactly the same openings.
The first chooses the best single command for all five opponents.
The second can preplan both commands for all five opponents.
The third chooses a common first command and can change the second only for opponents distinguishable in the observed history by the cue.
The last knows the opponent at the outset.
For a cue that misses the ball, every second command produces the same result.
No bound supplies labels or future actions to an acting policy.
Count only within-menu opportunity, never call it the best achievable football.
The difference between the middle two bounds isolates information after movement starts under perfect knowledge of this finite table.
Also count changes to first impact and clean reception.

A gain of two receptions per hundred for the best common pair over stock justifies fitting a physical policy.
An extra one per hundred from splitting on visible motion justifies expanding the observation model.
Below that threshold, still run a lightweight matched information control and explain the small opportunity.
Choose the revision time with more room for new information, earlier on an exact tie.
Choose a smaller action set if it preserves almost all of the information opportunity.
Record the choice and fit details before training.
The main comparison will hold both command times, initial action and available movements constant and vary only access to the updated observation.
Use standard immediate and the existing stopping controller as references.

## Pilot decision before fitting

Across [200 development openings](opportunity.json) with five responses each, default play reached 702 of 1,000.
At the 100 ms cue, the best common plan reached 892 and branching on visible history reached 924.
At 250 ms those numbers were 888 and 934.
Only 14,980 of 20,000 changes at the later cue altered first contact.
Steering alone preserved 37 of the 46 additional receptions at this cue.
Keep all five commands and the 250 ms cue.
For clean receptions the later common and visible bounds were 687 and 688.
This is reason to suspect deflection exploits even if the main comparison works.

Use 3510000-3513999 for training and 3520000-3520999 for validation.
Generate all 25 ordered command pairs against each of the five practiced responses.
Measure reception and clean reception separately.
Learn one payoff per pair and possible response from the opening.
A fitted constant plan and a 40-bin table of projected defender offset are the simple controls.
Also try a single hidden layer of 48 tanh units with 125 sigmoid outputs using the same opening projection and the six reflected inputs.
Standardize with training means and scales only.
Use binary cross entropy, Adam at 0.005, batches of 128, 80 epochs, fixed seeds 17, 41 and 73.
Do not stop early or select a seed.
Average predictions across these three fits.
Use the simpler table unless the ensemble adds at least 0.5 percentage points of validation reception with the matched update.
Record each fit, the table, the best constant and a separately fitted clean objective on validation.

Weight possible responses equally at the opening.
Choose the ordered pair with the highest expected value.
Break ties by menu order, straight first.
For the matched comparison, fix the first command and the time of the second command in both arms.
Give only the updating arm the change in the observed velocity vector since the opening, rounded in 0.5 m/s bins by magnitude.
Learn frequencies of training responses in each bin with one pseudocount per possible response.
Reweight the same predictions and choose the best available second command.
A missed cue cannot affect a play.
Use the outcome table only to practice and check the online implementation.
No fit gets the actual response when choosing an action.

As an exploratory check, refresh the belief on each later 50 ms sighting using a separate frequency table for each tick.
The two-command value model cannot fully account for previous revisions in this check.
Do not use this variation for selection.
For an execution check, change lag without retraining.
Freeze evaluation sizes, independent opponent panels and checkpoints before looking at new outcomes.

## Frozen checkpoint and confirmation

The three networks together scored 4,155 of 5,000 on [validation](validation.json), 49 above the table.
Use that architecture for both objectives.
The best constant from training is pair 12, a 0.04 radian turn away from the defender's initial side on both commands.
The [checkpoint](checkpoint.json) SHA-256 is `0bb2db56ef1ad703f98811e030a57b6c171f4d2b2532d986ff497406aa7c1b48`.
A clean-only checkpoint is included for a separate reward sensitivity.
Do not choose a new policy based on any results below.

- Primary, 3530000-3537999, one run per start from the original five using defenseFor.
  Compare sustained reception with a 250 ms observation against executing the same opening plan without that observation.
  Require a gain over one percentage point with paired 95 percent lower limit above zero.
  A football recommendation also needs consistent transfer and credible contacts.
  Check a positive change in clean and direct receptions before crediting better passing through clear lanes.
- Matched, 3540000-3540999 crossed with all five durations.
  Report each duration separately and calculate overall intervals by averaging the five copies of each opening.
  Record mixed wins and losses, physical changes and apparent wins near the defender.
- Transfer, 3550000-3553999 with hidden prior runs of 1, 3, 5, 7, 9, 11, 13 or 15 ticks, sampled by the existing response stream.
  Long, 3560000-3561999, use the existing 16-18 m challenge with original responses.
- Motor sensitivity, 3570000-3571999 under 100, 150 and 250 ms command lag.
  Keep the weights unchanged, compare the same opening and policies within each lag and never pool copies.
- Opponent sensitivity, 3580000-3581999 under the independent fixed-fit and history defenders from the timing study and the separate control-seeking defender.
  Hold the attacker fixed against these forecasts of how long to keep running.
  Do not provide the defending action to the passer.

For each condition retain the default, Experiment 002, the best constant, a learned single command, a learned two-command plan, the matched update, repeated updates from 250 ms through contact and the clean-objective plan and update.
Count first passes, control destinations, changes in commands and contacts, wins and losses.
The independent direct proxy requires no defender touch, the receiver as second contact and at least 32 cm estimated horizontal distance from the defender's centre.
It cannot determine if a real body would block the ball.
Keep every start in the denominator.
Use diagnostic contrasts to separate effects of extra actions, training, new information, repeated updates and the objective.
Any later intervention requires fresh confirmation.
