# Why did a later look change the pass?

**In all three switches from carrying to passing, the best pass kept exactly the same score.**
The best carry became riskier.
Only one of the six changes of action or teammate needed a newly available passing option.
These are the player's estimates on recorded plays against one unfamiliar squad.
Keep the current controller.

## A single defender changed the choice

In [case 57](../matched/README.md#cases-to-inspect), Away 6 saw Home 10 twice.
The early readings came 200 and 250 ms after the receiving decision.
The late ones came at 350 and 400 ms.
At the choice 700 ms into the play, both estimates were within 15 cm of Home 10.
The same seven teammates were eligible with the same aims and swings.
The best pass to Away 10 kept its score.
One unused pass to Away 9 fell from -0.321 to -0.506.

One difference was how long ago the receiver saw the defender.
The [projection](https://github.com/tony-ng-vn/Footbal-Manager/blob/4d0273017e74dd2d06c6bae9e62080e8775479d8/src/small-match/perception/sight.ts#L25-L31) stops half a second after a sighting.
The player expected to need 488 ms to prepare the original carry.
A record already 450 ms old left just 50 ms of forward motion to predict.
A record 300 ms old left 200 ms.

| Inputs at the choice | Best carry | Pass to Away 10 | Pass minus carry | Winner |
| --- | ---: | ---: | ---: | --- |
| All early | 2.064 | 2.017 | -0.047 | Carry |
| Only the age changed to late | 1.376 | 2.017 | +0.642 | Pass |
| Only the age restored to early | 2.064 | 2.017 | -0.047 | Carry |
| All late | 1.210 | 2.017 | +0.808 | Pass |

At the earlier age, even using both the later position and velocity left the player carrying.
At the later age, every combination led to passing.
The two middle rows are hypothetical inputs, scored without moving anyone.

Age affects both the projection and the [weight given to a challenge](https://github.com/tony-ng-vn/Footbal-Manager/blob/4d0273017e74dd2d06c6bae9e62080e8775479d8/src/small-match/perception/reach.ts#L59-L73).
Hold the later position and velocity fixed.
The two forecasts put Home 10 about 0.90 m apart at estimated release.
With the shorter projection, the original carry had zero interception cost under either weight.
Extending the projection alone raised its cost to 0.766.
Giving the threat its full later weight raised the cost to 0.854.
Home 10 posed the greatest threat in both positive cases.
The cost is five times the raw risk in the [chooser](https://github.com/tony-ng-vn/Footbal-Manager/blob/4d0273017e74dd2d06c6bae9e62080e8775479d8/src/small-match/player.ts#L125-L144).
Other uses of age, such as estimating pressure or deciding whether a longer carry is possible, are unchanged in that calculation.

In the original live trials, the early schedule led to a carry and then a pass to Away 11.
The late schedule led to a pass to Away 10 that left 669.764 ms sooner.
Neither pass produced a direct reception.
The hypothetical scores describe the first choice only.

## How often did this happen?

The [comparison](protocol.md) repeated 90 approaches and 134 pairs of sighting schedules.
Of these, 89 had a new choice and a fresh ball at the common cutoff.
They came from 42 distinct plays.
Multiple comparisons can share the same play.

| Press | Choices | Options changed | Same kick despite changed options | Kick changed | Carry to pass | Different teammate between passes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.64 | 50 | 19 | 14 | 8 | 1 | 2 |
| 0.86 | 39 | 10 | 4 | 8 | 2 | 1 |
| Both | 89 | 29 | 18 | 16 | 3 | 3 |

The 16 changes came from nine distinct plays.
Ten changed how the player carried the ball.
In 14 of 16 changes, substituting a single defender's complete later record reproduced the exact later kick.
In all 16, restoring one earlier record reproduced the earlier kick.
The individual records and the separate fields answer different questions.
Changing a field updates every selected rival together.

| Change across selected rivals | Alone reproduced the later kick | Alone restored the early kick |
| --- | ---: | ---: |
| Position | 6 | 10 |
| Age | 3 | 6 |
| Velocity | 0 | 0 |
| Presence of an expired track | 0 | 0 |

These counts can overlap.
Five of the 224 rival records were missing on one side.
For those records we tested only the whole record or its absence.
The results depend on interactions between inputs.
For example, in case 47 the pass to Home 6 won only when all three of position, velocity and age changed.
The original carry ceased to be available.
Reverting any one field returned the player to carrying, but none restored the exact earlier kick.
In case 19 with one look, changing position alone reversed the choice.
With two looks the player switched from Away 3 to the newly eligible Away 8.
The other two changes of teammate both came from case 33.

## Reproduce

Use the folder from [the sighting comparison](../sightings/README.md) containing `approaches.json` and `sightings.json`.
Use Node 24.13.0, Python 3.12, Git and Bash.
Fetch the method commit if it is missing.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin af93ff29145cd39e5f5d144fda29bb1e368e663d
bash research/intelligence/stopping/receiving-glance/reproduce.sh --components PATH/TO/SIGHTING_RUN
```

Open `report.html` and select All early, then check Age.
The report also lets you compare the two real schedules, examine individual rivals and check the winning aim and swing.
All estimates come from the archived private views.
The replay validates the original 90 controls and the [fixed choices](../matched/README.md) before mixing any fields.
The ordinary chooser and a separate observer must agree on every ordered candidate, benefit and winner.
Switching just the selected rivals' facing together left all measured scores unchanged.

The [published summary](results.json) covers 728 combinations plus 448 single-opponent substitutions.
An independent recount matched all 900 summary values and 19,485 candidate scores in 1,176 tables.
The full tables in `alternatives.json` have SHA-256 `8306d0385b78be29c20d2bd796eff1b88903d46485bf5ed72101944ab5ac07d1`.
The report and its underlying records reproduced byte for byte.
One low-priority CPU on macOS arm64 used development openings 78700000 through 78700007.
The first opening took 24.43 seconds (20.88 CPU seconds).
The full comparison took 141.23 seconds (118.79 CPU seconds).
The clean command took 80.08 seconds (79.96 CPU seconds), including 81 checks and report generation.
The final phone layout was regenerated and checked against both datasets.
The [earlier live comparison](../matched/README.md) also reproduced on offline Debian 13.8 x86_64 for opening 78700005.
One low-priority virtual CPU reproduced all eight originals, 36 fixed sensor replays and 36 live trials in 567.893 seconds (558.254 CPU seconds).
Both operating systems gave the same target and timing change in case 57.
There was no new training, controller selection or gameplay change.
