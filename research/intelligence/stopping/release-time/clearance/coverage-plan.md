# Was a closer opponent missing from the forecast?

[The strike study](README.md) scored only defenders seen at the request, 50 ms earlier and 200 ms earlier.
An opponent without those observations can still reach the pass.
Does the extra reading help when every opponent counts?

Use the same archived 356cf8e game, 32 fixtures, 78600000 through 78600007, both side assignments, two initial pressing instructions and one unfamiliar squad.
Require the same [310 request records](results.json), including the 116 scored strikes and every paired forecast, by SHA-256.
Run the first opening before all eight.
Use one low-priority CPU and a 15-minute limit per run.
No new starts, training or changes to a player's actions.

## Compare on the same pass

Keep the same ball, aim, request, preparation estimate and contact step.
Use the distance from the closest of all 11 real opponents to that original segment at the strike as the answer.
The physical state is available only to the scorer.

Compare the two existing forecasts using three sets of private information.

1. **Paired** keeps the original observations unchanged.
   Score those forecasts against all opponents as a check on the original sampling choice.
2. **Visible** adds opponents seen at the request without both earlier readings.
3. **Memory** also includes opponents still in the player's memory but out of sight at the request.
   This is the main comparison.

In every comparison use the [same saved projections](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/release-time/clearance/lane.ts) for the paired players.
For every added player, use the native [movement projection](https://github.com/tony-ng-vn/Footbal-Manager/blob/356cf8e22269e303346fb2deef01e34242e87a97/src/small-match/perception/sight.ts#L29-L32) on the player's own belief.
Account for time already projected since the last sighting.
Use the same added points for both forecasts.
An opponent missing from memory contributes no predicted point.

Report the mean absolute error in cm with and without the extra observation, counts of smaller, equal and larger errors, and how often the nearest opponent was paired, visible without both earlier readings, remembered only or missing.
Report ties in physical proximity separately.
Preserve the [original tie tolerance](protocol.md) for prediction errors.
Show both initial pressing instructions, short passes under pressure, individual openings and the effect of dropping any single opening.
Keep all 116 strikes, including failures.
Do not turn a missing defender into a missing score.

## Interpretation

The original strikes and paired forecasts are known.
The full set of opponents at contact has yet to be compared.
Look for lower error with memory under each press, at least six contributing openings per press and no reversal when dropping one opening.
If the gain holds, test it on other squads before drawing conclusions about timing.
If it does not, report where the paired estimate was misleading.
No result here alone establishes better decisions or receptions.
