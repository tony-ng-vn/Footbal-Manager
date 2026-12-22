# What waiting explains

## Before opening the new draws

The old pressure archive was the development set.
The old result and its [256 motion hashes](linked-archive.txt) reproduced through the isolated clock adapter.
The table uses the original marker criterion for all 64 draws.
Both mirrors must succeed.
Gain and loss are relative to the private rule.

| Opposing schedule for A | Private | Clock | Private only | Clock only | Both | Neither | Recovered original four |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Once at 200 ms](round0b.json) | 13 | 9 | 4 | 0 | 9 | 51 | 0 |
| [Hold from 200 ms](round1.json) | 13 | 13 | 0 | 0 | 13 | 51 | 4 |
| [Once at 250 ms](round2.json) | 13 | 8 | 5 | 0 | 8 | 51 | 4 |
| [Hold from 250 ms](round3.json) | 13 | 8 | 5 | 0 | 8 | 51 | 4 |
| [One jittered request](round3.json) | 13 | 7 | 6 | 0 | 7 | 51 | 1 |

On 9868500, 9868508, 9868524 and 9868818 the fixed request was refused at 200 ms and the chosen and held requests both launched at 250 ms.
Looking only at these four examples would also make an unconditional 50 ms delay appear sufficient.
That delay loses five other releases.
Keeping the earlier opportunity and checking the actual support leg at each decision recovers all 13 without any ball input.
The [shoe challenge](round4.json) rejects every one of the four original private gains on both sides.
The [development history](feedback-dev.json) predates the first fresh release.

## Frozen primary comparison

There are 48 ordinary and 48 wider openings.
The two mirrors are one draw, and the different alternatives are not new openings.
The endpoint requires a supported A-first forward transfer, original complete continuation, positive B separation without a subsequent B contact, and an independently reachable B with matching launch or continuing stride.
The following counts are conditional on the frozen marker model.
They include every refusal, loss, incomplete path and duplicate in the denominator.

| A command | Launch | Complete | Solo useful | A first | Useful A first | Pressure | Longer support | Strict useful A first | Strict pressure |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Private | 74 | 77 | 59 | 30 | 24 | 10 | 6 | 0 | 0 |
| Once at 200 ms | 68 | 80 | 46 | 25 | 18 | 7 | 4 | 1 | 0 |
| Hold from 200 ms | 85 | 78 | 54 | 30 | 22 | 8 | 5 | 2 | 0 |
| Once at 250 ms | 63 | 79 | 37 | 23 | 14 | 5 | 2 | 0 | 0 |
| Hold from 250 ms | 71 | 79 | 41 | 27 | 17 | 6 | 3 | 1 | 0 |
| One jittered request | 60 | 77 | 41 | 19 | 14 | 5 | 3 | 1 | 0 |

All denominators in this table are 96.
Launch uses the original activation, complete means both original marker paths completed and solo useful counts supported transfers without B.
Only the last two columns require the independent full-surface and outgoing checks.
No arm produced a mirrored pressure clearance even at the intermediate compatibility check before the stricter outgoing audit.

| Private compared with | Private only | Alternative only | Both | Neither | Net per 100 | Descriptive sign probability |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Once at 200 ms | 3 | 0 | 7 | 86 | 3.125 | 0.25 |
| Hold from 200 ms | 2 | 0 | 8 | 86 | 2.083 | 0.50 |
| Once at 250 ms | 5 | 0 | 5 | 86 | 5.208 | 0.0625 |
| Hold from 250 ms | 4 | 0 | 6 | 86 | 4.167 | 0.125 |
| Jitter once | 5 | 0 | 5 | 86 | 5.208 | 0.0625 |

The [signed comparison](report/contrasts.csv) conditions the exact two-sided sign calculation on discordances under exchangeability.
Only two discordances contribute to the primary comparison with retry.
The observed margin is too small for the registered engineering rule.
It also provides little precision about generalization outside these starts.

### Where those counts came from

| Private versus retry | N | Private | Retry | Gain | Loss | Both | Neither |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary pressure | 48 | 7 | 6 | 1 | 0 | 6 | 41 |
| Wide pressure | 48 | 3 | 2 | 1 | 0 | 2 | 45 |
| Original complete in both | 74 | 10 | 8 | 2 | 0 | 8 | 64 |
| Both complete with B opportunity | 46 | 10 | 8 | 2 | 0 | 8 | 36 |
| Both complete with matching clean isolated reaches | 35 | 9 | 8 | 1 | 0 | 8 | 26 |
| Both A commands launched | 70 | 9 | 8 | 1 | 0 | 8 | 61 |
| Deliberate supported solo B in both | 35 | 4 | 4 | 0 | 0 | 4 | 31 |
| Deliberate solo B and both original paths complete | 32 | 4 | 4 | 0 | 0 | 4 | 28 |
| Longer support on A | 96 | 6 | 5 | 2 | 1 | 4 | 89 |
| First marker actor A | 96 | 30 | 30 | 4 | 4 | 26 | 62 |
| First useful marker action by A | 96 | 24 | 22 | 2 | 0 | 22 | 72 |
| Useful marker action by solo A | 96 | 59 | 54 | 5 | 0 | 54 | 37 |
| Independent projected first actor A | 96 | 39 | 39 | 3 | 3 | 36 | 54 |
| Both stricter paths complete | 11 | 0 | 0 | 0 | 0 | 0 | 11 |

The common subsets are selected after the trials and cannot replace the primary denominator.
There were 54 paired B-only marker opportunities including ordinary stride, of which 35 had a supported deliberate B action.
Only one of those 35 also had a strict B-only path with matching activation.
B actually interferes in the original marker model.
In 20 private draws A made a useful transfer alone but an unchanged A launch faced a credited B-first strike in the pair.
The same count for retry is 17 under the paired report definition of a useful isolated A and credited first B.
These conditional switches have no independent physical certification.

Both policies launched on 70 draws, private alone on 4 and retry alone on 15.
Neither launched on 7.
The actual full trajectories were identical on both mirrors of 42 draws.
The 86 neither-positive draws include 70 on which both policies had at least one independently censored mirror.
Across the 96 draws, 85 had some strict censoring in one or both alternatives and 80 in both.
A 0-to-0 strict score therefore cannot establish equal control quality.
The [complete paired indicators](report/pairs.csv) include each leg and the alternatives.

## Two marginal gains and a real threat

- On **9884007**, both policies reach first in the original model.
  The private rule uses 150 ms while retry uses 200 ms.
  The same low material point moves 4.915324 mm on retry's right mirror and 5.019591 mm on its left mirror.
  The 5 mm support limit therefore removes the retry draw by 0.019591 mm.
  The private values are 1.901529 and 1.965252 mm.
  Both opponent-only strikes fail support at over 13 mm.
  The private marker is already 5.533 mm inside the boot surface, while the retry marker acts with 3.891 mm of air.
  Both paths are censored.
- On **9884231**, a position at time zero followed by a second sight at 50 ms allows the private runner to start at tick 1.
  The clock does not start asking until tick 4.
  All ten of its gate inquiries fail.
  The fixed request is refused and the opponent-only marker strike fails the support limit on both mirrors.
  The private marker is about 3.523 mm inside the boot, with an earlier right-side cutoff at 0.625281560 s.
  No clearance is physically credited.
- On **9884212**, the additional private gain over the one-shot clock is recovered by retry at 300 ms, two ticks beyond the original request.
  A single tick 5 request does not recover it.
  A's marker responds with 15.780 mm of air.
- On **9884206**, B starts at 150 ms, touches at 0.712303238 s, and passes the stricter check in both contests and alone.
  A starts at 300 ms with private timing and 250 ms with retry.
  The right-side B gap is 0.889 mm and the low material point moves 3.652 mm.
  This is evidence that a moving opponent can make a supported earlier action here.
  It establishes neither possession nor a clean A clearance.
- On **9884017** and **9884240**, retry earns a stricter useful A-first transfer on both mirrors.
  B alone declines and misses in both.
  They are two useful actions without the independent threat required for a pressure clearance.
- On **9884218**, private launches at tick 4 on the right and tick 3 on the left.
  B cannot reach the ball in isolation.
  This is the only mirrored private or retry launch-schedule discrepancy in the 96 primary starts.

The [two-sided witnesses](examples.jsonl.gz), [compact readout](sides.txt), [all differences](differences.csv) and [full-mesh recheck](recheck.json) keep these cases reproducible.
The directed [accuracy check](RECHECK.md) preserved order and identity, contact class and support decisions on 24 runs.
The largest world-space material discrepancy was below 1e-12 mm.
The maximum shift in the incoming bracket estimate under finer subdivision was below 0.000018 microseconds.
That numerical agreement does not remove the physical mismatch between a marker and the actual shoe.

## Independent response challenges

Each row uses the same 24 fresh openings with both mirrors.
The speed comparison changes release speed by 0.45 m/s about the original value while preserving release position.
A single half-cycle intervention changes the initial phase of one actor.
The fixed and held clocks receive the same camera schedule in every condition.
All pressure and useful counts below refer to the conditional marker score.

| Condition | Private and retry launches | Private and retry useful first | Private and retry solo useful | Private | Fixed | Retry | Private only | Retry only | Both | Neither |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Unchanged | 21 / 24 | 6 / 6 | 13 / 12 | 3 | 2 | 3 | 1 | 1 | 2 | 20 |
| Blind A | 0 / 24 | 0 / 6 | 0 / 12 | 0 | 2 | 3 | 0 | 3 | 0 | 21 |
| 300 ms transport | 11 / 24 | 2 / 6 | 5 / 12 | 1 | 2 | 3 | 0 | 2 | 1 | 21 |
| B opposite phase | 21 / 24 | 7 / 8 | 13 / 12 | 2 | 1 | 3 | 0 | 1 | 2 | 21 |
| A opposite phase | 1 / 19 | 0 / 1 | 1 / 2 | 0 | 0 | 0 | 0 | 0 | 0 | 24 |
| Faster | 21 / 24 | 12 / 10 | 19 / 17 | 6 | 5 | 6 | 0 | 0 | 6 | 18 |
| Slower | 15 / 24 | 3 / 2 | 8 / 7 | 0 | 0 | 0 | 0 | 0 | 0 | 24 |

The private launch time or launch decision moved on both sides of 8 faster and 19 slower starts.
The six faster positive draws all kept their original private launch timing.
No launch change produced a new pressure advantage over retry.
On 9884402, private advances from 200 ms to 150 ms when the delivery is faster and declines on the slower branch.
The held clock stays at 200 ms.
The private standard path fails support and the faster one still fails independent surface agreement.

No private kick started with the camera blind.
At 300 ms delay every first sight arrived at 300 ms.
The 22 individual launches occurred at 350 ms on 20 sides and 400 ms on two.
Twenty-four sides declined as too late and two as off line.
On 9884400, moving first sight from 100 ms to 300 ms changes the private launch at 150 ms to a too-late decline at 350 ms.
The clock executes the same 200 ms movement with either view.
The underlying marker label changes, but even the original private response occurs with 2.392 mm of air.
See [the paired cue ledger](changed.csv) and [the concrete decisions](examples.jsonl.gz).

At 200 ms a half-cycle phase shift changed the observed plant bits on both mirrors of 9 B shifts and 10 A shifts.
Many other runners were between plants at that instant.
There is no claim that the entire gait or all contacts are symmetric.
None of the changed conditions satisfied the stricter pressure endpoint.
No learning or human reaction time can be inferred from these observations.
