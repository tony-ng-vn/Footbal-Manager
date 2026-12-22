# The same margin no longer orders a player to turn back

The original check was treating a runner fitted exactly on the support line as being beyond it.
That switched the allowed distance from a target from 2 m to 0.6 m.
The new version compares the intended construction with the line before rounding.
It retains the original coordinates inside the permitted area.
This is a tactical support rule.
It does not change any offside decision by the referee.

## Independent check

I froze [the independent protocol](line-check-plan.md) before observing the candidate in the earlier sensitivity study.
The [patch](../line/decision.patch) appeared with SHA-256 ac517a55298f2e349cb491c49bf0329b46951c9bda506cb8288c413906913c87.
The reviewed base was fa0d8af.
It applied cleanly.
A fresh archive passed [221 tests](package-line-test01/result.log) with zero skipped, and a separate [TypeScript check and production build](package-line-build01/result.log) succeeded.
This check covers the patch on its own.

Apply three tiny sideways changes at the first free moment after the same pass in each opening.
The changes are +41 nm, -41 nm and +10 micrometres.
Keep a +1 mm comparison separate.
Look ahead twelve seconds for the first target difference over one centimetre, any player or the ball more than a metre apart, and a different player or type of touch in the ordered log.
Keep the same zero-change, replay-only and identity controls from the [original study](sensitivity-notes.md).
The unchanged and sign-logging probes matched for every stream.
Before and after are separate sets of paired worlds.
A new rule can change later opportunities and even the carriers.
These 108 perturbations share just twelve seeds.

| Setup | First separation at the false equality | Any target over 1 cm | Any player over 1 m | Ball over 1 m | Different contact identity |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original, 36 | 36 to 0 | 36 to 4 | 34 to 2 | 23 to 0 | 20 to 0 |
| Ends reversed, 36 | 36 to 0 | 36 to 4 | 35 to 2 | 23 to 0 | 20 to 0 |
| Plans exchanged, 36 | 36 to 0 | 36 to 10 | 35 to 6 | 19 to 3 | 17 to 3 |
| All, 108 | 108 to 0 | 108 to 18 | 104 to 10 | 65 to 3 | 57 to 3 |

The 1 mm intervention still produced a target gap over 1 cm in all 36 trials with either source.
We have not removed legitimate sensitivity.
This does not prove the remaining reactions are all legitimate.
The three remaining changed contact identities after the smaller interventions share the same unusual start.

## Verify the sign separately

[The audit](line-evidence.py) independently recomputed the position as a fraction of the actual binary inputs for the unperturbed and positive 41 nm run in all 36 openings.
There were 136,751 branch decisions including 56,068 at negative depth, which still use the old test.
All agreed with the exact comparison on this sample.
For 17,208 positive or zero depth applications with exact equality, the old floating comparison at the same inputs would have ordered 4,246 checks.
The new version ordered none.
It also identified the 1,720 real excesses among the 80,683 nonnegative depth applications.
The more expensive arithmetic was needed 226 times.
Some intermediate decisions are superseded, so these are counts of branch evaluations, not movements.
Do not add them to the earlier independent motor study.

I generated 12,997 boundary calculations at nonnegative depths with role inversions, unsymmetrical defensive positions, tactical drops and shifted plans.
The stock calculation disagreed 969 times.
Two shorter candidate clamps modeled in [line-truth.mjs](line-truth.mjs) disagreed 613 and 792 times.
The frozen rule agreed throughout.
A deliberate challenge of 5,808 negative-depth calculations produced 332 mismatches in both the original and the candidate.
The untouched negative test can miss a tiny genuine excess when a role starts behind the team's origin.
This is a deliberately concentrated set of near-boundary values.
It measures arithmetic, not how often people make the mistake in a game.
See the [examples](line-truth.json), [original plans](line-evidence-base.json), [reversed ends](line-evidence-flip.json) and [exchanged plans](line-evidence-swap.json).

## Follow the three remaining contact changes

In 9877005 with plans exchanged, Home 10 has a 3.71 m difference in target at 5.35 s.
The second run moved only the ball, by 41 nm at 1.45 s.
The player's position now differs by about 3 nm.
The receiver contest in src/small-match/player.ts compares time estimates for the same slow ball.
One branch requests a goal-side position.
The other screens a passing lane.
Both actions are classified as press.

[The five private views](line-interrupt.json) reproduce the original complete stream digests after adding a read-only probe.
I extracted the player's information about Home 7 and the ball, and [changed just the velocity outputs](race-why.mjs) at or after the predicted stop in the private forecast.
Every forecast retained its old horizontal position for the same query.
A JSON round trip is required for the control assertion because JSON converts negative zero to zero.
This check runs on the original interception code, with a separate version of the arithmetic change absent from the decision code being exercised.

- Without intervention, a residual velocity near 9e-17 m/s kept the loop refining the time of an already stopped ball.
  Home 10 and Home 7 tied at 1.528125 s.
  Comparing the identifiers as strings leaves Home 10 in the direct race.
- Returning zero velocity after the stop changes the estimates to 1.527538 and 1.524745 s.
  Home 7 wins the time comparison.
  The same ordering holds for all five inputs.
- Putting the tiny residual back for every late velocity query restores the tie on all five inputs.
  The winner is an estimated contender for a loose ball.
  No simulated foot has been moved and no actual possession has been awarded in this diagnostic.

The [controlled readings](race-why.json) locate an independent issue in the player's perception.
It is a reason to check the endpoint of the velocity forecast, and it cannot be attributed to the support-line rule.
Full 90 minute matches remain a separate test.
Changing an eventual score is not an estimate of more realistic play.

## Repeat

Use the unchanged fa0d8af tree and a fresh experimental checkout of the same base with only the two files from decision.patch among gameplay and tests.
The linked scripts refer to their own receipts directory.
The replay scripts use Node 24.
For a fresh measurement, keep the input manifests and start a separate copy without the generated sensitivity-line and edge-line receipts.
From the patched checkout run line-sample.mjs with the arguments line, base then 9877000 through 9877005 as separate integers.
Run line-read.mjs with the same arguments.
Repeat for 9877006 through 9877011 and with flip and swap in place of base.
Use the same one-worker limiter.
From the reviewed checkout run the following read-only commands with D set to the receipts folder and W to the frozen checkout.

```sh
python3 -B "$D/line-evidence.py" base flip swap
python3 -B "$D/line-truth.py" "$W"
node --single-threaded "$D/race-why.mjs"
```

The instrumented [race recorder](line-interrupt.mjs) specifically uses the patched source and the arguments line swap 9877005.
It refuses to overwrite its saved observations.
