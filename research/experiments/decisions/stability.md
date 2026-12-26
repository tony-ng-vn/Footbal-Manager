# C4.1. Does a predictable roll interrupt play?

## Protocol before capture

Pin main at fffb848a24746b03745b3b153a26024e5aefe2d6. Use seeds 2519401 to
2519412 in both team orders. Keep the reference opening side by seed.
Use 180 seconds of natural 11v11 play per opening. Keep both orders together
when assessing consistency. Branches diverge after decisions change. Compare
whole openings, never pair individual passes after divergence.

Compare the live displacement test with the same 70 cm threshold applied to
distance from roll(initial private ball, elapsed time) for open-play kicks.
Keep restarts, the live velocity estimate including its zeros, scoring, expiry,
rechecks, recovery and motor unchanged. No C2 patch. Track both distances on
each eligible tick. Count expiry first. Separate predictable travel, deviations
and cases where only the forecast would cancel. Log alerts, re-aims and fresh
choices. Check the ordinary instrumented stream against untouched main.

Count open-play pass plans separately from strikes aimed at a named player.
Report the first control or strike after release, including opponent first,
self, teammate, stoppage or unresolved. Count clean deliveries separately.
Do not award a completion for a request. Exclude restarts from plan and
strike counts. Include lost or abandoned plans. Use the actual contact
sequence, with no second cutoff beyond the end of the opening.

A repeat is another powered carry by the same player before a different
player touches the ball, a different strike or a stoppage. Ignore own soft
contacts and control. Count each extra strike, chains and longest runs.
Separate repeats without a new ranking from fresh choices. Count no forward
gain when the second strike is level with or behind the previous one in
attack coordinates. Report both orders, how many openings worsened and
rates per carry strike. A long chain must not count as one harmless repeat.

## Decision rule

For advancement require fewer predictable cancellations and more executed
targeted passes. Do not ship if repeat count or rate, no-gain repeats, or
opponent-first pass rate rise, or if gains hide recurring regressions across
seeds. Inspect same-plan repeats, clean deliveries, cases of missed disruption
and execution cost before any rollout. This is a screening sample. A favorable
result still requires a fresh confirmation, a keeper check and a separate
performance check. No training or changes to shipped play.

## Result

Keep production unchanged. The change made the player start fewer plans,
but produced fewer passes, more repeated carries and more opponent-first
outcomes. The [48 rows](stability.csv) give one row per opening and mode.
All 24 instrumented live event streams matched untouched main exactly.
Both orders of the first seed also matched frame by frame.

### Repeated carries

| Across 24 openings per mode | Live | Path | Openings with an increase |
| --- | ---: | ---: | ---: |
| Powered carry strikes | 1,810 | 1,894 | 13 |
| Chains with at least two carries | 313 | 278 | 8 |
| Additional carries in a chain | 1,092 | 1,213 | 16 |
| Additional carries per 100 carry strikes | 60.3 | 64.0 | 15 |
| Additional carries with no forward gain | 94 | 120 | 14 |
| Repeats under the same plan | 2 | 349 | 24 |
| Same plan and no forward gain | 0 | 25 | 17 |

There were fewer chains but more extra kicks. The longest chain was 28
strikes on live and 26 on path. Pooling both orders per seed, repeats rose
in nine of 12 seeds. No-gain repeats rose in eight, fell in two and tied in
two. A lateral or backward touch can be useful. This is a direction measure,
not a classification of bad decisions or visible circling.

A carry plan starts at a full choice. Unlike a pass, it cannot be re-led
by the receiver check. Of the 349 same-plan repeats, 346 had a tick between
the two strikes (including the second decision) where the ball had moved
over 70 cm and the new check kept the plan. All 349 occurred on distinct
decision ticks with positive swing commands at the second strike. These
are not multiple collision events from the first tick. Among repeats under
a fresh plan, no-gain cases were nearly flat at 94 and 95. The 25 extra
same-plan no-gain cases account for 25 of the 26 net increase arithmetically.
The openings diverged, so this does not identify individual displaced plays.

For example, seed 2519401, normal order, home-11, path mode. A plan made at
tick 1720 led to powered carries at ticks 1720 and 1732. At 1728 the ball
was 0.86 m from its starting point and 0.38 m from its prediction. The player
used the same plan again. The second strike was 0.37 m behind the first.
As a counterexample, seed 2519403 in normal order went from 40 to 62 repeats
while no-gain repeats fell from ten to zero.

### Passing

| Open play | Live | Path |
| --- | ---: | ---: |
| New pass plans | 3,393 | 2,585 |
| Passes struck toward a named teammate | 863 | 826 |
| Clean delivery | 618 | 559 |
| Other teammate play, including recovered deflections | 107 | 92 |
| Opponent first | 114 | 134 |
| Passer first | 15 | 22 |
| Stoppage / unresolved / timing review | 4 / 4 / 1 | 4 / 11 / 4 |

The percentage of plans producing a strike rose from 25.4% to 32.0%.
The denominator includes fresh plans to the same recipient. Fewer plans
can improve that percentage while reducing the actual number of passes.
Clean delivery per strike fell from 71.6% to 67.7%. Opponent first rose
from 13.2% to 16.2% and worsened in eight of 12 seed pairs. Clean delivery
requires the intended teammate to control or strike next with no intervening
deflection by anyone else. Other team play includes a different teammate
or the target after a deflection. Unresolved cases remain in the denominator.

### What did the guard interrupt?

On live, 2,914 distance resets were within 70 cm of the projected path.
Of these, 1,235 occurred after a recorded pass or carry strike on the plan.
The guard also retires old instructions. Removing those resets is not an
unconditional improvement.

Of 1,146 such pass resets, 199 followed a pass strike. Among the 947 before
a strike, 640 immediately chose the same target again and 144 chose a carry.
A reset is not equivalent to losing a pass. Before a pass strike, expiry
resets went from 142 to 324 and resets with over 70 cm of prediction error
went from 143 to 183. Risk crossings with a switch before a pass strike
were similar at 740 and 736. These are controller events. Another player
may already have acted. They are not a census of genuine lost opportunities.

For all actions, the CSV separates expiry first, both distances over the
limit, travel only (predictable), and prediction error only. Retained counts
ticks where the unused check would reset. Checks are route rechecks. Alerts
count upward risk crossings and switched counts a change on such a tick,
possibly coinciding with offside. Other overrides are outside these counts.
Released passes and carries are attributed by the command on the contact
tick. A foot still powering a contact during chase is outside these counts.

### Next question

Does the problem come from keeping a plan after the strike it was meant
to execute? Compare the same path check only before the first powered
strike, then revert to the live check. Keep follow-through and recovery,
do not force a pass, and log both fresh and reused repeats. This proposal
has not been tested. The present study provides no rollout or speed claim.

## Reproduce

Use Node 26, Git and tar with the pinned revision available locally. Run
from the repository root with a fresh output directory. The capture uses
two instrumented temporary archives and an untouched control.

    python3 tools/compute.py --lane batch -- node research/experiments/decisions/stability.mjs artifacts/c41-live
    node research/experiments/decisions/stability-report.mjs artifacts/c41-live | cmp - research/experiments/decisions/stability.csv
    node --test research/experiments/decisions/*.test.mjs
