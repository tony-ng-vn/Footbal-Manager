# Why the prototype is on hold

## A separated boot still receives force

The finite volume fixes the disputed descending-ball error.
A different failure remains in the [simultaneous response caller]($EXPERIMENT_CHECKOUT/src/small-match/rules/contact.ts:168).
It admits a previously loaded boot within the existing 2 mm compliance band.
That band can span actual free space.
A near foot or an entry in the prior contact list is insufficient evidence that it is supporting a load at this instant.

At fresh seed 9871850, step 42, away-4 makes a real touch at fraction 0.194045928.
At fraction 0.200728814, home-8 reaches the ball.
The away boot is now moving away at 2.420568 m/s and has 0.134796 mm of clearance.
It nevertheless receives a 6.723452 N s contribution in the same group as the home touch.
The opposing impulse is large enough to drive the ball back later.
It does not close a gap at the same instant.

| Saved case | Foot receiving the disputed response | Clearance, mm | Applied N s | Inward speed before, m/s | After isolated other hit, m/s | Earliest return, microseconds later |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Fresh 9871850, step 42 | away-4 | 0.134796 | 6.72345 | -2.42057 | +6.75827 | 19.947 |
| Fresh 9871851, step 43 | home-8 | 0.016799 | 11.96353 | +0.00978 | +8.84160 | 1.900 |
| Stock prefix from 1158, step 1160 | home-10 | 1.052575 | 3.72957 | -1.73649 | +3.27370 | 321.599 |
| Round-nine prefix from 1158, step 1160 | away-8 | 1.998703 | 5.10714 | -1.63694 | +4.28303 | 466.672 |

The [return calculation]($PHASE1/ball/rounded/returns.mjs) applies the ordinary isolated response to the reached foot at the measured state.
It then follows the independently integrated ball against the other boot's existing recoil trajectory.
The [full return records]($PHASE1/ball/rounded/returns.json) include the true joint solver output and the alternate free trajectory.
The alternate calculation is a diagnostic bound for that isolated continuation.
It neither models all later interactions nor supplies a replacement contact solver.

A second check reconstructs recoil from the public initial motion, the first impact and the ankle limit without reading internal traces.
At 9871851, omitting recoil would produce 0.041907 mm of apparent overlap.
The real post-impact sweep instead leaves 0.016799 mm clear.
See [public record reconstruction]($PHASE1/ball/rounded/public-check.mjs) and [reconstructed distances]($PHASE1/ball/rounded/public-distances.json).

The number of open reactions alone hides a regression.
The 88 new actual-motor runs have eight open prior reactions each on stock and combined.
Four in the combined model occur on a different seed and step from the stock episodes.
Those four reflect one underlying state and its reflected and reordered variants.
On the exact achieved input for 9871850 step 42, stock also admits an open response, at 0.104539 mm.
The rule is inherited and a changed trajectory can expose it in a new place.

A stronger counterexample comes from development seed 9871301, step 33.
On the same input, stock arrives 0.050796 mm inside at the first hit, and its second reaction sees 0.009592 mm of overlap.
Refining that first time removes the late penetration.
The second reaction now sees 0.041203 mm of air and still delivers 1.05932 N s.
This fails the requirement of zero new loads across a gap even without a different lead-in.

The [six captured steps]($PHASE1/ball/rounded/witnesses.json) include all players, motor commands, feet, spent swings, ankle maps and unrounded inputs.
The [standalone reproducer]($PHASE1/ball/rounded/reproduce.mjs) checks the public output, retained feet and ankle state against those receipts.
The [cross-version log]($PHASE1/ball/rounded/witnesses.log) includes the same-input stock, flat, cylinder, refined ground, passive-only and combined comparisons.

## Forced returns and the limit of ankle motion

The real motor continues to push when the commanded path cannot fit.
At development 9871301 step 47, the ankle reached its 0.29 m travel limit.
The combined run retained 8.587 mm of overlap, compared with 15.926 mm in the independent stock history.
When stock is restarted from the combined step's exact input, it retains 8.583 mm.
The difference between complete histories therefore cannot be credited to the local geometry formula.
In eight development weak opposed runs, 56 combined retained steps exceeded 2 mm, compared with 60 on stock.
The combined model also raised the worst development solo peak from six to thirteen contacts per 100 ms.

These adverse cases remain relevant even though all 88 new motor runs stayed within the allowance.
There were 2,256 individual combined impulses at 1,248 instants, 18 strikes and no early fresh impulse, repeated powered swing, guard exception, mirror failure or ordering failure.
Eight reactions at positive gaps came from prior support as described above.
The largest measured difference between virtual and translated normal speed was 4.073 m/s.
The motor still treats those motions separately.

Of the 16 fresh continued-pressure histories, 12 remained loaded at the end.
On the matched withdrawal command at 0.5 seconds, all 16 cleared within 66.7 ms.
The first half of the matched records was checked for identical impulses.
All 16 falling approaches with withdrawal also cleared, at most 216.7 ms after the request.
Continuing to push and physically letting go therefore give distinct results.
See [the actual motor evidence]($PHASE1/ball/rounded/motor-evidence.json), [first raw motor batch]($PHASE1/ball/rounded/fresh-m1-motor-raw.json.gz), [second raw batch]($PHASE1/ball/rounded/fresh-m2-motor-raw.json.gz) and the [diagnostic summary]($PHASE1/ball/rounded/negative.log).

## Two archived contests

The two prefixes use the original seed 83167 and restore the full motor history before step 1158.
A distinct onset requires a measured loss and return of contact.
The release measurement follows private recoil through the interval and distinguishes a transient recoil reset from the retained state.
The archive includes both the old planar episode record and the 3D release measurement.

| Prefix through 1158 | Raw peak in 100 ms | Raw impulses in 600 ms | Onsets in peak | Onsets in 600 ms | Peak integrated impulse magnitude, N s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Stock, combined continuation | 15 | 15 | 4 | 4 | 68.90246 |
| Round nine, combined continuation | 27 | 34 | 2 | 5 | 143.95059 |

Every tested continuation reproduces the two raw peaks from the corresponding input.
They are individual physical solver contributions and must not be relabeled as 15 or 27 decisions.
The largest hidden recoil reset in the measured windows was 9.40 mm and 10.21 mm respectively.
Both histories reach only very low lifts, with at most 0.379 mm and 0.258 mm bottom clearance at impact.

The isolated step-1158 stock start produces one touch at fraction 0.866234 on the combined version.
The round-nine start produces none.
Restoring the separately archived step 1160 produces four and three individual contributions respectively.
The isolated stock-prefix prior gap is 1.050088 mm.
Continuing from 1158 gives 1.052575 mm because the intervening steps evolve first.
The isolated and continuous round-nine gaps both round to 1.998703 mm.
The [step hashes and per-window scores]($PHASE1/ball/rounded/qualified-burst.json) and [unfiltered impulse and release records]($PHASE1/ball/rounded/qualified-burst-raw.json.gz) distinguish these two comparisons.

The solver-only [round-seven control]($PHASE1/ball/round7.diff) was applied to a copy of the original contact file and verified as Git blob c28ad44f63b2635c1a4a51bc8dbb2290d19889d7.
The [separate support admission study]($PHASE1/compression/caller/PLAN.md) and [pinch analysis]($PHASE1/receipts/pinch-plan.md) remain separate.
This study preserved the original compression implementation, earlier-contact allowance and 24-impact guard.
It did not repeat the zero-tolerance intervention.

## Gameplay changes

These are actual 12-second histories from kickoff.
Each cell gives raw contacts, strikes and 100 ms peak.

| Start | Stock | Cylinder with original ground timing | Standalone passive fallback | Combined |
| --- | --- | --- | --- | --- |
| 83167 | 28 / 5 / 15 | 28 / 5 / 15 | 29 / 5 / 15 | 47 / 5 / 27 |
| 2201 | 11 / 4 / 2 | 11 / 4 / 2 | 10 / 3 / 1 | 10 / 4 / 1 |
| 9871251, changed ends and roster | 19 / 4 / 8 | 18 / 4 / 7 | 19 / 4 / 8 | 9 / 4 / 2 |
| 9871900, reversed ends | 8 / 4 / 1 | 8 / 4 / 1 | 8 / 4 / 1 | 8 / 4 / 1 |
| 9871901, reversed ends and roster | 7 / 4 / 1 | 7 / 4 / 1 | 7 / 4 / 1 | 9 / 5 / 1 |
| 9871957, reversed ends and roster | 7 / 4 / 1 | 7 / 4 / 1 | 7 / 4 / 1 | 9 / 5 / 1 |

The refined geometry-only and combined variants give identical complete sample hashes on these runs.
The older round-seven solver alone also reproduces the combined 83167 and 2201 hashes at 12 seconds.
This implicates ground timing in the changed live route into the contest.
It prevents attributing those changes to the rim or the weak-swing fallback alone.

On the three fresh live prefixes the stock history had no elevated contact above the boot side.
All three stock and cylinder-only hashes match exactly.
No changed direct kind or actor was found when the stock solver was applied to the same achieved inputs on the combined path.
The changed 9871901 history gained a later away-9 strike at 11.596 seconds.
The changed 9871957 history gained a later away-6 strike at 10.539 seconds.
The altered motor histories had created new opportunities.

On 2201 with the standalone correction, the recovered home-10 touch at 10.670826 seconds removes the old 10.691667 strike and 10.700000 touch.
Control occurs at 10.875 seconds instead of 10.900 seconds.
By 14.3 seconds, both complete games have five strikes, but the receivers differ.
Stock reaches home-5 at 14.174441 seconds.
With the standalone change, away-9 touches at 12.619458 and controls at 12.983333.
With full retiming, home-6 touches at 12.005232 and controls at 12.358333.
No team-quality conclusion follows from these short clips.

See [verified development histories]($PHASE1/ball/rounded/verified-live-comparison.json), [held-out live events]($PHASE1/ball/rounded/live-evidence.json), [extended sequence]($PHASE1/ball/rounded/follow-on-live-raw.json.gz) and [direct replay hashes]($PHASE1/ball/rounded/fresh-direct.json).

## Cost and uncertainty

The contact solver has a cheap relative disc rejection step.
Only nearby candidates with changed speed or an elevated trajectory use the 34-round root bracket.
A supported top checks a handover only when a cap leaves.
There is no uniform time grid across all players in production.
The independent reference uses a fine time grid outside the game.

Each benchmark rotates six versions in one warm single-threaded Node process.
Twelve measured CPU samples per version and panel follow warm-up.
The two benchmark runs give the following medians in microseconds per stepBall call.

| Panel | Stock, runs 1 and 2 | Combined, runs 1 and 2 |
| --- | --- | --- |
| 2,880 recorded 22-player input steps | 0.532 and 0.516 | 0.630 and 0.604 |
| 512 close elevated controls | 0.341 and 0.374 | 3.943 and 4.064 |

That is about 17 to 18 percent more collision CPU on this short recorded input mix.
The synthetic close flights cost about eleven times stock.
They contain 347 true hits and 165 misses.
The candidate got all 512 right.
Stock added 15 false hits and missed 234 true ones.
The earlier flat version added 37 false hits.
The [two timing runs]($PHASE1/ball/rounded/qualified-cost.json), [repeat measurements]($PHASE1/ball/rounded/repeat-cost.json) and [timed input reference]($PHASE1/ball/rounded/qualified-timed-oracle.json.gz) preserve the comparisons.
These figures exclude the rest of the match, the renderer and data collection.
They do not establish a whole-game performance guarantee.

The production search assumes an ordinary local entry or turning point within a short physics interval.
The independent scan gives strong coverage of the measured inputs and does not prove the absence of every narrower multi-reversal event.
The effective cylinder, horizontal foot recoil, inherited turf behavior, powered foot approximation and support compliance are modeling limits.
The next experiment should distinguish finite-duration compression from a new collision after a real opening.
It should use the captured steps and original pinch before trying fresh opposed approaches.
It must preserve the guard and raw impulses.
