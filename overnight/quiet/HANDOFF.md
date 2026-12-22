# Why 1,063 passes produced no shots

**The team in possession rarely got a central look, and neither side ever commanded a shot swing.**
Across both sides in 9898104 111D, players scored a shot option in 7,744 of 7,776 fresh live kick decisions.
Only one live shot won the comparison.
The player lost the shooting opportunity while getting into position.
A separate speculative choice on a kick-in stayed on hold and the restart became a pass.
There was no powered shot for the boot to miss.

## One decision at 59:33.55

At tick 71471, away-10 saw the ball 21.07 m from goal with home-4 only 1.15 m from the ball.
Of five aims, the best shot scored -3.21 against -4.20 for carrying and -7.39 for passing.
These are relative scores, not probabilities.
The player was 1.97 m from the ball, but the approach was 1.22 m off the selected line and turned 0.665 radians from it.
Starting a swing required less than 0.20 m and less than 0.50 radians.
He spent six ticks chasing with zero swing.

By 59:33.85 the freshly observed ball had moved 0.728 m, enough to trigger a new comparison above 0.70 m.
No one had touched it in between.
Only six ticks had elapsed, short of even the minimum seven-tick expiry.
A carry now beat the shot -2.87 to -3.36.
The next physical event was a passive touch during a chase at 59:34.314, followed by a carry strike at 59:35.412.
The carry first chosen at tick 71477 had itself ended without a strike.
See [the private ranking and commands](index-trace.json), [the adjacent events](index-checks.json) and [the approach calculation](findings.json).

## How often players got close

| Both sides combined | 9898104 111D | 9898104 111 | 9898107 111D |
| --- | ---: | ---: | ---: |
| Score | 0-0 | 1-0 | 0-0 |
| Pass strikes, including restarts | 1,063 | 1,064 | 1,077 |
| Midfield entries / open midfield passes | 20 / 745 | 31 / 618 | 22 / 737 |
| New live choices within 20 m of goal centre | 24 | 173 | 32 |
| Of those, within the lateral width of the goal area | 3 | 101 | 11 |
| New live choices within 15 m | 0 | 33 | 1 |
| Live decisions scoring a shot option | 7,744 | 7,756 | 7,703 |
| Live shot choices | 1 | 35 | 1 |
| Distinct shot plans with a positive swing request | 0 | 23 | 0 |
| Physical shot strikes | 0 | 11 | 0 |

The index had 1,040 open-play passes.
Of 82 passes first touched by another teammate in the final third, 62 began there and 20 crossed from midfield.
The entry rule requires the first distinct teammate contact within four seconds, with no opposing touch at release.
It does not establish control.
On 19 of the 20 entries the same recipient had the next control or strike within four seconds.
None led to a fresh decision within 20 m before the next opponent touch, stoppage or new entry.
Allowing defensive deflections until an opposing control or strike left that result unchanged.
Neither rule directly connected any of the 31 comparison entries to its 11 shots either.
This is a limited way of tracing a passage, not a full history of the attack.

All 24 close index decisions came from two away players in two clusters separated using a four-second gap.
Twenty-one were wider than the goal area's lateral edges, defined here as absolute y above 9.16 m.
Three had too little opening to score a shot option.
Of the other 21, a carry won 17 times and a pass won four.
In seven, a shot led after preparation costs and lost to a carry once the engine accounted for interception risk.
All 24 had an actual opponent within 3 m, and 23 registered pressure from private sightings.
All 11 comparison releases also began with a defender within 3 m.
A nearby defender alone cannot explain the zero.
See the [index recount](index-events.json), [lateral split](index-sensitivity.json) and [comparison checks](comparison-checks.json).

## What the comparison rules out

The only fixture difference on 9898104 was the exchange of both directness values, home and away moving from 0.32 and 0.65 to 0.65 and 0.32.
Both 22-player starts were identical.
Coaches remained active and the histories diverged.
Directness changes the ranking of passes.
Repricing the same recorded options switched 576 live actions between passing and carrying in 111D, without adding a single shot choice.
In 111, one shot choice would instead rank behind a pass.
This rules out a simple claim that changing the pass score on the index views alone would recover the 11 shots.
It does not isolate one team's effect or predict where the game would go after a different action.

The observer saw 23 distinct commanded shot plans over 105 ticks in 111, with 11 strikes.
The first began at tick 14623, just 0.169 m off line with a defender 0.70 m from the ball.
The strike came at tick 14629, substep 0, fraction 0.804003, with ball speed rising from 0.94 to 16.87 m/s.
Using the initial choice clock for the contact would miss eight of the 11 releases.
Moving every contact two decision ticks later accepted zero of 6,804 index impulses.
A chosen aim, command and physical impulse answer different questions.

## Challenge and decision

The [predictions](PREDICTIONS.md) and [code and results](frozen.json) were frozen at 13:17:35 UTC before inspecting 9898107 111D.
That game also had one live shot choice and zero shot commands.
Away-9 switched from chasing to pressing after four ticks.
The stronger prediction of equally scarce opportunities failed on all three cuts, with 32 close choices, one inside 15 m and 11 central versus 24, zero and three.
The repeat had a different interruption.
These selected cases establish neither a general rate nor a justification for changing the 0.70 m rule.

**Keep gameplay unchanged.**
Next, trace how recoveries and subsequent touches put a player in a central shooting position, including losing attacks, before considering any change to the approach or pass policy.
A future integration check should preserve the exact frame, event, coach, score and path digests when observation alone is enabled.

## Verification and scope

The checkout was $EXPERIMENT_CHECKOUT at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Role was local diagnostic 54, with no pending order for quiet at coordination 38e33b92d94c68ce96c3c90715a6892daf056bcf.
No checkout change, new seed, install, browser, worker pool, GPU or publication was needed.
The reviewed Joint correction was applied only to temporary source snapshots inside this folder.
All three accepted replays matched the producer source, fixture, both starts, score, ordered events, coaching changes, final frame, sampled paths and the 108,001-frame digest per game.
The [resource ledger](usage.jsonl) records 139.17 CPU seconds through the original verification, including the rejected attempt.
Accepted replays took 32.83, 33.83 and 33.99 CPU seconds.
The [failed signed-zero check](REJECTION.md), approved serialization-only retry and [feedback](feedback.json) are retained.
A later aggregate check compared a Python tuple with its saved JSON array.
The [corrected verifier](source/bundle.py) reproduced all six reports and the findings byte for byte and rejected a one-tick alteration.
All simulations and measured findings were complete before the original cutoff.
After interruption, only local packaging and verification of existing evidence resumed.
See [reproduction and checks](README.md), [the research-only patch](quiet.patch) and [relative checksums](SHA256SUMS).
