# Frozen cross-play for Experiment 003

This plan precedes all replays on the three inclusive ranges below.
It tests the saved policies from f9f8dbbcaf50138bc1bf15a3ebbfd179c6fef904 without fitting, choosing a round or revising a policy.
The [competition study](../competition/protocol.md) used different openings for training and validation.
Its validation results motivated these questions and contribute no trial to the answers.

## Decisions and scoring

Use the original unmirrored passStart distribution and finishPossession with passOptions, the six-second clock and the stock outcome definition.
One tick is 50 ms.
A followed by a number fixes the ticks before #8 starts approaching.
D followed by a number fixes how long #3 continues running before resuming the normal controller.
A0 and D0 act immediately and also match the fitted constant baselines.
Each learned player chooses once from its own detached opening observation using decide.
No policy sees a seed, the rival's decision, a future sighting or a replay outcome.
Use the live five-response [Experiment 002 attacker](../reference.ts) as a separate opponent.
It can reconsider from its own successive sightings while waiting, so keep it separate from the constant timing panels.
Share physical results only for identical actions on the same opening, after the live reader has made its decisions.
Keep all openings, including failed passes and plays ending without control.

Count a reception when #8 passes first and #7 gains sustained control.
A clean reception also requires no defender touch.
Report defender control, any attacking control (including receptions), loose balls and failed first passes alongside receptions.
Denial means no reception, including loose balls and attacking recoveries.
Use [paired comparisons](../../stopping/paired.ts) for gains, losses, differences and approximate 95 percent intervals.
Use one observation per opening for one opponent.
For a panel, give every timing equal weight within each opening before estimating uncertainty.
Report each opponent separately even when the average is positive.
A practical gain must exceed one percentage point and have a lower paired limit above zero.
A zero-variance comparison has no estimated interval.
Treat intervals as pointwise for these frozen policies, with no selection or multiple-testing claim.

## Fixed opponents and cross-play, 3130000-3133999

On all 4,000 openings compare the fixed attacker with A0 on reception against D12 (its trainer) and separately D0.
Compare the fixed defender with D0 on denial against A0 (its trainer), checking actual control separately.
Report the three contrasts independently and flag a reversal against D0.

Cross immediate play, fixed practice, uniform practice and all four rounds each of latest-only and history practice on both sides.
Also face every attacking checkpoint and A0 with D0, D4, D8, D12 and D16, and every defending checkpoint and D0 with A0 through A20 in even steps.
Retain counts for each pairing, each policy's action frequencies and changes from the previous round, starting with the fixed fit.
Look for action cycles by comparing with two rounds earlier.
Treat round four as the endpoint in both series.
Measure forgetting against the original trainer as the paired change from fixed practice to round four in reception or denial.
Also report the largest drop between any earlier and later stages against the same already practiced opponent, from its first inclusion onward.
Use the actual training order, with the attacker updating before the defender each round.
These extremes and changing-rival scores are diagnostics.

## Transfer, 3135000-3136999

On all 2,000 fresh openings compare every attacking checkpoint with A0 against D2, D6, D10 and D14.
Compare every defending checkpoint with D0 against A1, A3, A5, A7, A9, A11, A13, A15, A17 and A19, then separately against the live 002 attacker.
Keep reception for attack, denial and control for defense, and show the other outcomes for each opponent.
Report the clustered panel comparisons and the weakest individual differences.
Check whether each improvement keeps its direction against every unfamiliar timing.
Do not use this stress test to pick a winner.

## Separate reward confirmation, 3140000-3143999

This is a new test of the [exploratory reward comparison](../competition/README.md).
Use only the denial and signed defenders saved together in ablation-defenders.json.
Both trained against A0 on the same 4,000 openings starting at 3114000 with the same bins and choices.
The signed score subtracts defender control from reception before minimization.
The fixed defender in checkpoints.json trained on other openings and cannot serve as the reward control.

On all 4,000 fresh openings the primary endpoint is defender control for signed minus denial against A0.
Check the secondary changes in reception, clean reception, attacking retention and loose balls.
Repeat against each odd attacker, live 002 and each learned attacker above.
Use the same opening grouping for the odd panel and show D0 as a separate reference.
Count changed decisions and trace which outcomes supplied or replaced defender control against A0, including whether #3 touched the pass directly.
Treat these contact checks as descriptions of this simulator only.
Keep the reward comparison separate from the original confirmation regardless of its result.

## Reproduction

Pin the SHA-256 digests of the three input files before execution.

| Input | Digest |
| --- | --- |
| [Checkpoints](../competition/checkpoints.json) | 9f10c25b3da00f1510d9adc2884bb76fc8fa43c301bd60925202524a46ed0a40 |
| [Reward defenders](../competition/ablation-defenders.json) | 5dc8cd3d8f8b5d344a10c670ffbb16ffc6a1e181b6c368b3df8c117e91fcaf88 |
| [Live attacker](../../stopping/results/policy.json) | 875f3013cd166998fd623bf66b8a07d9d384e2f7d0dea57f5859124ebdfe1125 |

Check direct replay parity on exposed openings first.
Repeat all three runs and compare the deterministic reports byte for byte.
Record runtime and physical replay counts separately from the number of policy pairings.
