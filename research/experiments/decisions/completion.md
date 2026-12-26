# C4.2. Does a completed strike explain the carry regression?

## Protocol before capture

Use the [C4.1 protocol and gates](stability.md) unchanged. Compare live,
path, clear and both on the same twelve development seeds and both team
orders. Reuse the verified live and path traces only after reproducing
stability.csv byte for byte. The pinned simulation and keeper fixture
match main at 9c63ddc8. Pair by opening, group both orders by seed and
keep the four mirrored goalkeeper fixtures separate from natural play.

In clear and both, discard the open-play commitment before deciding on
the first observation of a spent swing following a positive swing request.
Use the player's own recovery signal. Do not wait for another position
check. Leave the independent motor and its recovery alone. The old carry
plan will also be absent from short-touch pursuit. Do not add a follow
plan, new timer, bonus, second distance test or special keeper behavior.
Only both and path use distance from predicted travel. Leave restarts alone.

Check completed commands against recorded impacts after play. Verify
equality up to the first intervention with the corresponding C4.1 arm.
Compare repeats per opening and per strike, no-gain repeats, plan reuse,
targeted strikes, clean deliveries, opponent-first rate and expiry before
a pass strike. Report expiries per pass plan as well as counts. Compare
both with clear as well as live, since a recovery change can mask a path
effect. Four successful keeper checks alone cannot qualify a change.
Do not roll out a change on these development openings.

## Result

Keep main unchanged. The combined rule stopped repeated use of a kick,
but players also lost the ball much more often after a carry. The passing
and expiry regressions persisted. See [the four rows per opening](completion.csv).
There are 24 three-minute openings per mode and 12 independent seed groups,
all previously used in C4.1. Counts are pooled. Rates divide pooled counts.

| Measure | Live | Path | Clear | Both |
| --- | ---: | ---: | ---: | ---: |
| Pass plans | 3,393 | 2,585 | 4,069 | 3,233 |
| Expired before a pass strike | 142 | 324 | 190 | 439 |
| Expiries per pass plan | 4.2% | 12.5% | 4.7% | 13.6% |
| Same recipient immediately chosen after expiry | 62 | 190 | 101 | 241 |
| Carry immediately chosen after expiry | 41 | 67 | 46 | 80 |
| New recipient immediately chosen after expiry | 39 | 67 | 43 | 118 |
| Targeted pass strikes | 863 | 826 | 881 | 872 |
| Clean deliveries | 618 | 559 | 602 | 595 |
| Opponent first after a pass | 114 | 134 | 121 | 146 |
| Opponent first per pass strike | 13.2% | 16.2% | 13.7% | 16.7% |
| Keeper outlet checks passed | 0/4 | 4/4 | 0/4 | 0/4 |

Adding path raised opponent-first rate by about three percentage points
with or without clearing. Both was worse than live in ten seed groups and
worse than clear in eight. The difference between both and path was small
and split six seeds each way. Avoid attributing that difference to clearing.

Expiry rate rose in every seed group when adding path to clear and every
opening comparing both with live. The live travel rule often reopens a
decision before its deadline. Letting the same plan continue makes the
deadline more likely to matter. Expiries are decisions, not lost passes.
Of the 439 in both, 241 immediately selected the same player. The count
that changed target or action still rose from 80 on live to 198 on both.
The four arms diverge in match state. These are not matched individual
opportunities. The experiment does not isolate a cause of the pass losses.

### Repeated carries and recovery

| Measure | Live | Path | Clear | Both |
| --- | ---: | ---: | ---: | ---: |
| Carry strikes | 1,810 | 1,894 | 1,347 | 1,332 |
| Repeat strikes | 1,092 | 1,213 | 405 | 435 |
| Repeat strikes per carry strike | 60.3% | 64.0% | 30.1% | 32.7% |
| Same plan used again | 2 | 349 | 0 | 0 |
| Repeats with no forward gain | 94 | 120 | 48 | 47 |
| Repeats with forward gain | 998 | 1,093 | 357 | 388 |
| Carrier played next | 1,524 | 1,626 | 710 | 727 |
| Opponent played next | 243 | 224 | 571 | 552 |
| Opponent first per carry strike | 13.4% | 11.8% | 42.4% | 41.4% |

Both reduced repeats in all 24 openings. Only two repeats on live used
the same plan, so eliminating plan reuse alone cannot explain the drop.
Of 657 fewer repeats between live and both, 610 were forward-moving in
the aggregate difference. A forward touch alone does not establish value.

We added the afterCarry columns after seeing the reduction. They classify
the next control or powered strike after each carry, using the pass outcome
boundary. Deflections alone do not establish possession. Stoppages, timing
ties and unresolved plays stay in the denominator. This differs from
the repeat measure, which breaks at another player's touch. The opponent
played next more often with both than live in every opening. The same
direction held in all 12 seed groups comparing clear with live. This
exploratory check is a warning about the cost of reducing repeat counts.

### Why the keeper changes

All orientations produced a first carry strike at 0.931 s. In live and
path, at tick 20 the keeper used the carry commitment to follow the short
touch while recovering. Both selected a pass at tick 30. Live reset to a
carry at 36. Path struck the outlet at 2.357 or 2.406 s.

In clear and both the keeper discarded the completed kick at 19. The
player held to recover at 19 and 20, then chased at 21. At tick 30 the
fresh choice was a carry. The second strike at 2.252 s was another carry.
No pass strike occurred in the 2.5 s window. These fixtures check the
strike and direction, not delivery to the teammate.

In the pinned src/small-match/player.ts, lines 444-450, short-touch pursuit
reads the old carry action and swing. Lines 497-503 also use the absence
of a commitment to enter recovery. Clearing the commitment changes movement
immediately, even when no second powered kick was imminent. This explains
the difference in the observed keeper commands. It does not establish how
much of the 11v11 effect belongs to each branch.

### Decision and checks

None cleared the C4.1 gates. Clear alone also reduced clean deliveries,
increased opponent-first pass rate and failed the keeper check. The next
diagnostic should isolate recovery movement from permission to strike.
Check whether ordinary pursuit can follow a reachable rolling ball using
private observations while the foot recovers. Keep clearing the kick, with
no stored dribble plan, possession guarantee or change to the motor. Test
the keeper and an outfield counterexample before another large comparison.

The original modes reproduced the C4.1 CSV exactly. All 48 new runs matched
the corresponding prior decision log up to the first clear and the events
strictly before that tick. The controller used its previous swing request
and current recovery signal. We checked the 2,231 clear and 2,204 combined
retirements against actual strikes on the preceding decision tick and
verified coverage of requested open-play pass and carry strikes. Open-play
shots also retire their plan. A strike during wind-down without a positive
request is outside this intervention. No world events enter the policy.

## Reproduce

Use C4.1's pinned archive and the same Node 26 setup. Reuse verified
C4.1 outputs if available, otherwise follow [C4.1](stability.md) first.
Use a fresh directory for the two new modes.

    node research/experiments/decisions/stability-report.mjs artifacts/c41-live | cmp - research/experiments/decisions/stability.csv
    python3 tools/compute.py --lane batch -- node research/experiments/decisions/stability.mjs artifacts/c42 artifacts/c41-live
    node research/experiments/decisions/stability-report.mjs artifacts/c41-live artifacts/c42 | cmp - research/experiments/decisions/completion.csv
    python3 tools/compute.py --lane check -- node research/experiments/decisions/stability.mjs --keeper
    node --test research/experiments/decisions/*.test.mjs

The keeper diagnostic reports each pinned assertion failure separately.
Inspect its output for all 16 verdicts. A successful diagnostic process
does not imply that the gameplay checks passed.
