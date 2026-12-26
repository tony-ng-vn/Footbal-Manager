# C4.3. Movement after a touch

## Protocol before capture

Hold the [clear-on-strike controller](completion.md) fixed. Separate two
steering decisions without restoring the kick. Use the same C4.1 engine,
private sightings, live travel guard, deadlines, scoring and motor.
Keep existing support, visibility, eligibility and foot recovery gates.
Do not add a dribble plan, use world velocity or force a next touch.

- Clear is the C4.2 reference. Compare the unmodified live results too.
- Coast changes the recovery hold target when the player has just touched
  a visible ball and has no observed motion. Request continuation of the
  player's own velocity for the steering horizon, with zero swing.
- Pursue changes the short-touch hold when there is no commitment and
  the freshly observed ball meets the existing speed and direction checks.
  Use the ordinary moving approach horizon and finish offset. No old
  swing is available. This can also apply after a deflection.
- Together applies both changes. Neither change applies on a restart.

First run all four keeper orientations and inspect the first outfield
carry in seeds 2519401 and 2519404, normal order. The original player
played next in the first case and lost the second on clear. These are
deliberately selected examples, not a frequency estimate. Confirm the
same play before intervention. Then compare full three-minute openings
on the same twelve seeds in both team orders. Reuse the verified controls.

Compare first control or strike after a carry, fresh and repeated carries,
no-gain repeats, clean passes, opponent-first passes, pre-strike expiry
and keeper outlets. Count decisions changed by each rule and distinguish
them from numbers of carries. Pair team orders by seed. Preserve the C4.1
gates including repeat counts and rates. These are development examples.
Keep changes isolated and do not ship gameplay from this experiment.

## Result

Keep gameplay unchanged. Following the visible roll recovered most of the
control lost when we cleared a completed kick. It also brought back most
repeat carries without reusing a single kick. Every new arm produced fewer
targeted passes and clean deliveries than main.

These are [72 new openings](pursuit.csv) plus the live and clear rows in
[the control file](completion.csv). Each column pools 24 openings. Rates
divide pooled counts. Group both team orders before comparing seeds.

| Measure | Main | Clear | Coast | Pursue | Together |
| --- | ---: | ---: | ---: | ---: | ---: |
| Carry strikes | 1810 | 1347 | 1425 | 1680 | 1684 |
| Same player played next | 1524 | 710 | 786 | 1362 | 1409 |
| Opponent played next | 243 | 571 | 565 | 263 | 219 |
| Opponent next per carry | 13.43% | 42.39% | 39.65% | 15.65% | 13.00% |
| Repeat strikes | 1092 | 405 | 478 | 967 | 1023 |
| Repeats per carry | 60.33% | 30.07% | 33.54% | 57.56% | 60.75% |
| Repeats on a reused plan | 2 | 0 | 0 | 0 | 0 |
| Repeats with no forward gain | 94 | 48 | 59 | 63 | 100 |
| Longest chain | 28 | 13 | 12 | 25 | 22 |
| Targeted pass strikes | 863 | 881 | 827 | 816 | 801 |
| Clean deliveries | 618 | 602 | 564 | 562 | 550 |
| Clean per targeted strike | 71.61% | 68.33% | 68.20% | 68.87% | 68.66% |
| Opponent first after a pass | 114 | 121 | 118 | 107 | 95 |
| Opponent first per targeted strike | 13.21% | 13.73% | 14.27% | 13.11% | 11.86% |
| Pass plans | 3393 | 4069 | 3958 | 3447 | 3242 |
| Expired before a pass strike | 142 | 190 | 194 | 155 | 137 |
| Expired per pass plan | 4.19% | 4.67% | 4.90% | 4.50% | 4.23% |
| Predictable travel resets | 2914 | 2346 | 2426 | 1986 | 1747 |
| Of those, before any strike on that plan | 1679 | 2346 | 2426 | 1986 | 1747 |
| Keeper checks passed | 0/4 | 0/4 | 0/4 | 2/4 | 0/4 |

Pursue and together reduced opponent-next rate and increased repeat rate
against clear in all 24 openings. Coast reduced opponent-next rate in
15 openings and seven seed groups. Together versus main split six seed
groups each way on opponent-next rate. There is no consistent advantage
over main. Pursue reduced no-gain counts in eight seed groups against
main, with three worse and one tied. Together raised the count in six,
with four better and two tied. A repeat can be a useful advancing dribble.
Neither a repeat nor a lateral touch proves the player circled the ball.

All three missed the [C4.1 gates](stability.md#decision-rule). Fewer
total predictable resets hide the disappearance of 1235 post-strike
resets on main. Pre-strike counts still exceeded main in all three arms.
Pursue and together produced fewer targeted strikes in nine seed groups
each against main. The lower pooled opponent-first pass rate in together
coexists with a lower clean delivery rate. Different choices change the
situations that occur later. These totals cannot say which individual
pass a player gave up or whether the next carry was the best option.

### Intervention checks

The earlier controls reproduced byte for byte at CSV level. All 72
traces and event prefixes matched clear up to the first intervention.
Recorded strikes and clearing were checked offline with verifyClears.
The controller receives no event labels. The C4.1 engine remains pinned
at fffb848a. The player, movement and keeper checks match main at 6edf9005.

| Changed steering decisions | Coast | Pursue | Together |
| --- | ---: | ---: | ---: |
| Coast ticks | 2249 | 0 | 2493 |
| Of those, last impact was own carry | 1358 | 0 | 1522 |
| Pursue ticks | 0 | 6854 | 7546 |
| Of those, last impact was own carry | 0 | 6316 | 7267 |
| Distinct carries followed by either rule | 1358 | 1270 | 1522 |

The last impact is the latest strike or passive touch before the
decision, reset at a stoppage. A later deflection changes the attribution.
Decisions can fire outside carry recovery, including after passes.
Several pursuit ticks can follow a single carry. As in C4.2, next play
means the first control or strike. A deflection from another player breaks
a repeat chain. Stoppages, ties and unresolved plays stay in denominators.

The smallest next check is to inspect the first fresh choice after the
same recovered carry. Compare which passes were visible, feasible,
selected and eventually struck. Separate a missing outlet from a lost
race or an abandoned pass before tuning preferences or adding memory.

## What the two examples show

All arms reproduced the events through the same first carry before any
steering intervention. Times below are match seconds. We look past passive
deflections to the first control or strike.

| Normal order | Clear | Coast | Pursue | Together |
| --- | --- | --- | --- | --- |
| 2519401, away-7 | Self 4.758 | Self 4.708 | Self 4.758 | Self 4.708 |
| 2519404, home-11 | Opponent 5.628 | Opponent 5.625 | Self 5.475 | Self 5.400 |

In 2519404, home-11 strikes at tick 98. On tick 99 the player has a
fresh ball position with zero estimated velocity. Coast asks to keep
moving. It leaves the player going 1.018 m/s at tick 100 versus 0.757
on clear. Both then aim at their own position to recover balance and
lose the race. Pursue matches clear through the start of tick 100, then
aims ahead of the rolling ball with a finish offset and no swing. The
player gets the next control. In 2519401 support takes priority at tick
72, and pursuit makes no difference to that recovery.

The two holds in the pinned src/small-match/player.ts (lines 444-450
and 497-503) use different targets. The motor in movement.ts steers on
planted steps and still limits acceleration, pace and collision response.
Coast is a request. It cannot guarantee constant velocity. Zero observed
velocity also includes a genuinely stationary ball.

## Keeper checks

Every orientation starts with a carry at 0.931 s. In pursue the keeper
chases at tick 20, one tick earlier than clear. Opposite sign and flank
values produce a pass strike at 2.357 s. Matching signs produce a second
carry at 2.136 s. In coast and together every second strike is a carry
at 2.205 and 1.995 s respectively. Neither passes any outlet check.
The fixture ends at 2.5 s and checks the strike, not receipt. These are
four orientations of one situation, separate from the opening counts.

## Reproduce

Use Node 26 and the verified [C4.2 outputs](completion.md#reproduce).
Use an unused output directory. The keeper command prints verdicts for
all seven modes even when an assertion fails.

    node research/experiments/decisions/stability-report.mjs artifacts/c41-live artifacts/c42 | cmp - research/experiments/decisions/completion.csv
    python3 tools/compute.py --lane check -- node research/experiments/decisions/stability.mjs --keeper
    python3 tools/compute.py --lane check -- node research/experiments/decisions/stability.mjs --probe
    python3 tools/compute.py --lane batch -- node research/experiments/decisions/stability.mjs artifacts/c43 artifacts/c42 --pursuit
    node research/experiments/decisions/stability-report.mjs artifacts/c41-live artifacts/c42 artifacts/c43 | cmp - research/experiments/decisions/pursuit.csv
    node --test research/experiments/decisions/*.test.mjs
