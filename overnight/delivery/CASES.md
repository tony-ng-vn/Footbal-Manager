# Inspect a single play

The event index comes from the named file.
Times are seconds from kickoff.
The 20 Hz decision tick stays in force over six physical steps at 120 Hz.
For a fractional step, subtract six times the decision tick from 120 times the recorded timestamp.
The integer part gives the zero-based step and the rest gives the fraction within it.
An exact shared boundary has no unique earlier or later physical attribution in these timestamps.
The recorded decision tick determines the command.
The ball speeds below are measured outgoing speeds in m/s.
Defender distance is body-to-body at the first 20 Hz sample after impact.

## A defender touches it but never gets possession

Use [the small recording](graze.json), taken from [2204 with both changes](openings/2204-stock-plus-both.json.gz), event 13.
This is a counterexample to treating an opponent's first contact as a turnover.

| Time | Tick | Player | Actual event | Ball speed |
| --- | --- | --- | --- | --- |
| 10.462092 | 209 | away-6 | Pass to away-11 | 8.318 |
| 10.477237 | 209 | home-9 | Passive contact despite an active pass request | 7.911 |
| 11.681862 | 233 | away-11 | Receive touch | 0.316 |
| 11.831982 | 236 | away-11 | Touch | 0.128 |
| 11.853414 | 237 | away-11 | Touch | 0.183 |
| 11.883333 | n/a | away-11 | Control diagnostic | n/a |
| 13.664125 | 273 | away-11 | Deliberate pass | 9.307 |

The first two impacts occur at physical offsets 1.451064 and 3.268451 within the same decision tick.
The first post-kick frame already contains the deflection.
The ball goes from (7.428, 5.887) at release, through (7.304, 5.913) at the defender, to (1.144, 5.285) at receipt.
Away attacks in decreasing x.
The result is a deflected completion gaining 6.284 m and an onward pass.
The onward pass needs its own outcome.

## Three development anchors on the unmodified engine

[All three passages](examples-v2.json) include the intervening events, real positions and follow-up.
They are from the reference arm only.
Different trajectories after an intervention cannot be paired to them by clock time.

### 83167, away-6

[Event 8](openings/83167-stock-plus-reference.json.gz) starts at 4.712853 s, tick 94.
Away-11 strikes at 13.296 m/s.
Away-6 touches at 6.051451 s on tick 121 with home-10 at 1.986 m in the next sample.
The ball leaves that touch at 1.980 m/s.
Away-6 reaches the control diagnostic at 7.683333 s and passes at 7.761865 s on tick 155.
The incoming pass completed for +2.364 m.
On that new release, event 11, home-10 immediately strikes a carry at 7.769880 s.
That is a lost second pass after an 8 ms gap.
A later control diagnostic by away-8 at 11.033333 s cannot undo that first action.

### 2201, away-9

[Event 13](openings/2201-stock-plus-reference.json.gz) begins at 8.059232 s on tick 161.
Away-6 passes at 11.203 m/s.
Away-9 touches at 8.520132 s on tick 170 and the ball leaves at 4.696 m/s.
The next deliberate play is home-10's pass at 10.691667 s on tick 213, at 2.124 m/s.
Home-10 only records control at 10.900000 s, after the pass.
The incoming ball was lost even though a teammate touched first.
Home-10 immediately touches the new pass again at 10.700000 s and strikes again at 12.982638 s.
This is an example of the new passer retouching the ball.

### 2202, home-10

[Event 17](openings/2202-stock-plus-reference.json.gz) begins at 13.301268 s on tick 266.
Home-6 passes at 8.446 m/s.
Home-10 receives at 14.154629 s on tick 283 under a defender at 1.660 m.
The outgoing ball is moving at 0.379 m/s.
Away-8 makes two passive contacts at 14.299884 and 14.300030 s.
The contacts are about 0.146 ms apart, on either side of a decision boundary.
Home-10 touches again at 14.345138 and 14.351463 s, controls at 15.208333 s and passes at 16.100563 s.
The final uninterrupted receipt begins at 14.345138 s.
The gain is +3.427 m.
The onward pass also completes, to home-11 for +3.072 m before a carry at 18.993016 s.
A rule that terminates the play at the first opposing impulse would miss this chain.

## One genuinely paired short request

[The two branches](short-choice.json) come from [9865201, low press, reversed ends, both changes](challenge-1/9865201-low-minus-both.json.gz).
At 46.400 s, tick 928, home-5 receives the same private observation, run estimates and preferences in both comparisons.
The two replays have the same prefix hash through that tick when only this player's selected command is omitted.
All other decisions still use the original fixture's policy.
Changing the selector for that one decision alters what home-5 requests.
For these two candidate routes, the alternative estimator leaves the meeting locations unchanged.
The predicted time to the home-4 meeting falls from 1.001 to 0.900 s.
Estimated risk falls from 0.160 to zero and the option value rises from 1.083 to 1.930.
The home-8 option moves from 1.418 to 1.531.

| Estimator | Target and request | Actual release | Actual follow-up |
| --- | --- | --- | --- |
| Original | home-8 at 17.435 m, swing 11.000 m/s on tick 932 | 46.714820 s at 4.691 m/s | away-7 touches at 47.454 s and controls at 47.658 s. |
| Revised | home-4 at 6.862 m, swing 5.781 m/s on tick 935 | 46.892262 s at 8.526 m/s | home-4 touches at 47.829 s, controls at 48.033 s and carries at 48.766 s. |

The original branch has an opposing strike at 50.272 s while chasing with no current positive swing.
It is a control-based loss and an unknown next deliberate action at four seconds.
The revised branch completes for +2.005 m.
A carry follows, so it gives no evidence of a completed short relay.
The harder requested swing produced the slower outgoing ball.

## An attempt to falsify that example

The [additional test](CHALLENGE.md) deliberately conditions on a factual strike in the two validation starts.
The eligible list is all 13 of the 20 changed decisions in which both options were passes and the opening, residual swing and time requirements were met.
Only five produced a strike on the actually played branch.
One was the already reported example.
The [full ledger](alternate.jsonl) and [five short recordings](alternate/) include re-plans and missing endpoints.
The remaining four cases are new comparisons of old starts.
They do not enter the decision rule.

| Seed, tick, opponent and ends | Original single choice | Revised single choice |
| --- | --- | --- |
| 9865200, 958, equal, plus | away-2 to away-4, 9.05 m aim, next pass, -3.73 m | away-2 to away-6, 15.33 m aim, next pass, +5.27 m |
| 9865201, 619, equal, minus | away-7 aims for away-6, away-8 plays next, +3.53 m | away-7 finds away-4, who passes, -3.96 m |
| 9865201, 734, equal, plus | home-3 cancels and later strikes under choice 766 | home-3 finds home-11, who carries, +11.88 m |
| 9865201, 928, low, minus | home-5, opposing control, unknown next action | home-4 carries, +2.00 m |
| 9865201, 706, low, minus | home-10 to home-6, opponent controls and home-10 recontrols, no next action in time | home-10 to home-11, who carries, +9.21 m |

The first two entries demonstrate opposite effects when both alternatives produce a real pass and both recipients then pass.
At tick 619 a more accurate choice of recipient costs 7.49 m of immediate signed progress.
At tick 958 the longer request gains 9.00 m relative to the shorter one.
At tick 706 the original selection has no four-second completion even though home-10 recovers control.
Four of five selected pairs executed both alternatives, compared with four of 30 under the original first-eligible rule covering all action switches.
Those fractions answer different questions and share a case.

## Changed meeting with an unchanged request

The [largest shift among the 17 original-policy releases whose intended player touched first after a changed meeting](audit.json) is [event 114](final-3/9865512-low-plus-turf.json.gz).
Away-6 strikes at 57.105688 s and 14.377 m/s.
Both selectors issue the same request for away-2.
The expected position moves 2.206 m, from (-9.824, -21.750) to (-11.043, -23.588).
The actual first contact at 58.660470 s is (-9.356, -23.612).
The prediction error falls from 1.919 to 1.687 m on the recorded path.
That comparison scores a prediction against a single realized ball.
It does not establish a changed action, causal gain or inclusion case.
