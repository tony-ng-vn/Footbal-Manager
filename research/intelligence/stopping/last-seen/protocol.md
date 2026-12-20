# Should a passer remember a rival who has slipped out of sight?

The [ordinary pass comparison](../ordinary-passes/README.md) estimated a defender's tendency across attempts in a 2v1 drill.
Here a passer in moving 3v3 play sees only its own teammates and rivals, including old tracks.
A defender who leaves the field of view may still threaten a lane.
Does the last observed location and movement help choose when to start the swing against unfamiliar opponents?

## Change one source of evidence

Use the [selected linear scorer](../../../small-match/release/selection.json) from the [original release study](../../../small-match/release/README.md).
Use the same two scores for starting now and waiting one 50 ms observation.
Break ties by starting now.
Exclude reconsidering the target from both choices to isolate the timing decision.
The original player could also reconsider.
No fitting, feedback or new threshold is allowed.

* Remember uses the ordinary [features](../../../small-match/release/policy.ts) of the proposed pass and the player's own view.
* Current omits rivals with positive sighting age when computing pressure, present and projected space, and their changes.
  Keep the original count of rival tracks so losing the location cannot act by simply reducing the head count.
* Start now and Wait always take their corresponding action.

Both players retain the same body, ball, teammates, current rivals and original pass proposal.
The proposal, current velocity estimates and shared count can already reflect previous sightings.
Only the final choice to start or defer may use different features.
This comparison concerns the extra value of recalled locations and movement at release.
It cannot isolate the value of looking in a different direction or prove why a rival disappeared.
The standard sensor can retain a lost rival up to 1.5 s and extrapolates motion for at most 0.5 s.
No player receives a seed, opponent profile, true hidden location or future event.

## Compare the same decisions

The focal team uses the ordinary support profile, with a 7 m preferred distance and 0.42 defensive depth.
Both opposing profiles use the same distance.
Use the existing [higher and deeper screens](../../../small-match/team/study.ts) at depths 0.25 and 0.60.
Depth is the fraction of the way from the ball back to the team's own goal.
These opponents differ from the one used for release practice.
The two support profiles appeared in a separate team study.
They cover two tactical styles.

For each opening play a minute against each opponent with the focal team on each side.
Collect the focal team's open-play pass opportunities under the original controller.
Use the [release hook](../../../../src/small-match/player.ts) with no previous request still active, no remaining swing power, no recovery or restart and at least three seconds of play left.
Keep all eligible decisions, including missed kicks, repeated requests and cases with no old tracks.
At each opportunity compare going with delaying once and then returning to the original controller.
Delay withholds the swing for one tick and retains the plan only while it remains valid.
After that the controller can change its aim or fail to kick.

Reuse the [existing sampler](../../../small-match/release/trials.ts) with the same support profiles at kickoff, checkpoint and continuation.
Match each checkpoint's players, ball, boots, private input and proposed pass to the original.
Verify unchanged decisions reproduce the original continuation, including events and observations.
Compare the stored memories and legs including their maps before and after branching.
Check that the default profile still reproduces the unmodified sampler.
No intervention may change the state before its decision.

## Measurement and decision

Use the [existing direct reception test](../../../small-match/evaluation/protocol.md).
The passer has one second to strike a pass.
Another player's control, a different first strike or a stoppage closes this chance.
Require at least two metres from the strike to first teammate touch and control by that teammate within two seconds of the strike with no intervening touch by anyone else.
The teammate who controls the ball may differ from the one in the original plan.

The primary contrast is Remember minus Current in direct receptions per eligible decision.
Report it separately for each screen.
Compute the rate from total rescues minus losses divided by total opportunities.
For opening i let d_i be the net gain and n_i the opportunity count over the two side assignments.
Include openings with no eligible decision.
With G openings, rate r and N total opportunities, use the standard error

```text
sqrt(G / (G - 1) * sum((d_i - r * n_i)^2)) / N
```

Report the approximate 95% interval as r plus or minus 1.96 standard errors.
Also resample whole openings with replacement 2,000 times using Python's Random with seed 59171000.
Keep the same draws for both screens and recalculate the ratio on each draw.
Check the 2.5th and 97.5th percentiles.
A gain requires positive lower bounds by both methods for both opponents.
If no direct outcome changes, report that the sample did not resolve a difference.
Counts of remembered tracks, changed features, changed timing, rescues and losses against immediate play, pressure, waiting and outcomes among stale tracks are descriptive.
Use the unmodified pressure estimate only to define comparable pressure groups for reporting.
Current still computes its decision input from fresh rivals only.
Report how many distinct openings had a direct outcome change, and how many altered starts could have changed reception in either direction.
Report failures to strike separately from passes without direct control.
Check the first rescue and first loss in opening order where available.
This study cannot justify a gameplay change or a claim about 11v11.

## Splits and budget

| Phase | Inclusive match seeds | Openings | Purpose |
|---|---|---:|---|
| Pilot | 78400000-78400007 | 8 | Check state restoration, profile assignment and timing. |
| Development | 78401000-78401031 | 32 | Verify coverage, replay and cache recovery. |
| Validation | 78410000-78410063 | 64 | Check the frozen method on fresh matches. |
| Confirmation | 78420000-78421023 | 1,024 | Score the two fixed comparisons once. |

Use one low-priority CPU worker for at most two hours per phase.
Keep all four matches for a seed together.
Validation must reproduce, include an old rival track and change the timing at least once in each profile.
Require legal choices, equal features when no rival track is old, and equal physical outcomes whenever the start matches.
These checks do not depend on the direction of the score.
Publish the method before validation.
Review and publish validation before reserving confirmation.
Use the existing ledger for the whole opening range and verify the final result without the cache.
