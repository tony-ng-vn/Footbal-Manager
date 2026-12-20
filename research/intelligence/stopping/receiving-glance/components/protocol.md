# Why did changing the observation time change a kick?

Two later sightings of Home 10 changed the target and timing in [case 57](../matched/README.md#cases-to-inspect).
At choice time both position estimates were within 15 cm of the rival.
The player's [projection](https://github.com/tony-ng-vn/Footbal-Manager/blob/4d0273017e74dd2d06c6bae9e62080e8775479d8/src/small-match/perception/sight.ts) stops after half a second from observation.
A track already 450 ms old can move only another 50 ms.
A track 300 ms old can move up to another 200 ms.
Age also affects how much the player trusts a possible interception.
We expect a change in the estimated cost of carrying and will check the contribution of age separately from position and velocity.

## Reproduce the choices before explaining them

Reuse all 90 [matched situations](../matched/protocol.md), including the 134 pairs of schedules.
Keep the same source revisions, input hashes and fixed recorded gaze.
Verify the original live control decisions and outcomes from kickoff and the earlier and later private rival records at the common limit.
Require the same fixed choices, including each list of eligible teammates, as in the published pairs.
Only analyse the 89 comparisons with a new choice and fresh ball there.
These include 224 selected rival records.
Five are present on just one path.
Keep missing choices in the coverage counts.
Several comparisons can involve the same play.

Before re-ranking, compare a projection of the [matched data](../matched/results.json) against the original fixed records.
Keep seed, team, press, tick, player and limit, then each group, count, private rival records (id, initial, full, early, late) and fixed picks.
Serialize that ordered array as compact JSON with a trailing newline.
The expected SHA-256 digests are `aba8943a83f7ce8fef81d795aa8b0e6a1450ffa425946e429d3a7006714c9745` for the first opening and `9f5a0b7da24f8d705c861b9de61c49297e33ef64cbf3be0967e15ed4fed2b8bc` for all eight.
Exclude true positions and live responses from that input.

Use the archived native chooser and [existing score capture](../values/README.md).
Check the full sequence of candidate kicks and benefits and the winning action, aim, swing and receiver against the unmodified chooser on every input.
Keep the ball, self, teammates, run estimates and tactical options as recorded.
Pass only private tracks to the ranker.
Use no future positions, simulated outcomes or true opponent state to produce a score.

## Which opponent mattered?

Start with all earlier observations.
For each selected rival substitute that player's entire later record, including disappearance or return.
Then start from all the later observations and put back that player's earlier record.
Compare the actual selected kick and the list of eligible teammates separately.
For a change of action or pass target, report which single substitutions reproduce the other choice and which undo it.
A change involving several players need not have a unique explanation.

## Which part of the observation mattered?

For rivals present in both versions, exchange three fields as groups.

1. Use the position the player estimated at the common limit.
2. Use the estimated velocity at that time.
3. Use the age of the sighting, which affects several parts of the chooser.

Keep facing fixed and verify that changing it alone leaves candidate scores unchanged.
For a track present on just one side use the complete record or its absence as a fourth group.
Never invent values for an absent opponent.
Change each field group across the selected rivals together.
Evaluate every combination so the effect of changing a field can depend on the other fields.
Keep the two real endpoints distinct from the synthetic mixtures.
These combinations examine the scorer only.
They cannot be treated as observations a player actually obtained or as new plays.

Compare action, recipient, aim and requested swing for the chosen kick.
Count an action change separately from a change of teammate between two passes.
Count a change to the list of eligible pass recipients even when the same kick wins.
Report whether changing a field alone reproduced the later kick and whether restoring it alone reproduced the earlier kick.
A field qualifies in either direction independently.
These counts need not add up to the number of switches.
Inspect changes to the best pass, the best carry and the route cost in the switches between passing and carrying.
For each switch between passing and carrying, keep the named pass fixed and report if it is unavailable.
Price it against the best available carry.
Also inspect the original carry if exactly the same aim and swing are still available.
Preserve the chooser's tie order.
A different list of options does not imply a different winner.

### When the age of a sighting matters

For switches between carrying and passing, inspect the best carry in the earlier schedule.
When that exact carry is available, check the recorded route risk using the archived projection and interception functions.
Keep the ball path, preparation time and swing fixed for that calculation.
For a rival present in both versions, the chooser uses age twice in this part of the calculation.
Age restricts how far the opponent can be projected and also discounts the threat of a challenge.
Use the earlier or later age independently for each of these two purposes, across the selected rivals together.
Keep the other inputs of each combination fixed.
An opponent present on just one side retains its actual age if present.
Check that using the same age for both purposes recovers the measured risk.
Record where the player expected each selected rival to be at estimated release.
Verify the maximum risk across individual rivals and retain every defender tied for the largest positive risk.
This describes the cost of a specific route.
It does not assign a new score to the whole action or simulate the touch.

## Limits

The original actions and outcomes are known.
This describes the scorer in the archived fixtures and tests no new controller, reception or timing benefit.
Use development openings 78700000 through 78700007 only, both sides and press 0.64 and 0.86, one unfamiliar squad.
Run the first opening first.
Use one low-priority worker, a 15-minute limit per run, and stop on a mismatch.
Do not change gameplay or train a model.
