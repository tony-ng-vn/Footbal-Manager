# What the receiver could change

The game can produce a useful first-contact pass with its existing motor.
The decision sometimes sacrifices a safe reception even when it later cancels.
The additional option failed the predeclared safety rule.

## Method

[PROTOCOL.md](PROTOCOL.md), [MEASUREMENT.md](MEASUREMENT.md), [FREEZE.md](FREEZE.md) and [SELECTION.md](SELECTION.md) record the design and timing of decisions.
[Sources](SOURCES.md) explain the separate tests of sight, direction, standing reach and moving interception.
A head turn earns no credit.
No code or foot parameters were transferred from a robot or another game.

In 11v11 the unmodified reference match supplies both squads, real tactics, attention, opponents, referee and motor.
The alternative opponent starts with away press 0.35 and line -3 m instead of 0.86 and +3 m.
The coaches can subsequently adapt.
That variant changes the path of the game, including both teams' deliveries.
Only the control and treatment of the same feed in the same fixture are identical up to the choice.
The home-only breakdown is included in [counts.csv](counts.csv).

For each original pass strike in 25 s, replay a single eligible choice from kickoff with up to seven seconds of follow-up after that release.
The evaluator assigns the player named in the passer's emitted lead command.
It stops looking for a first choice when the original incoming delivery ends.
This is a way of constructing matched trials, not a local activation signal available to every player.
The receiver sees no passer ID, target instruction, unobserved teammate, true ball velocity, spin or future event.
All other requests must match on the first changed tick.
Later player and coach observations are free to respond.
Each feed starts independently from its original path.
Never combine consecutive interventions as though they occurred in one running match.

The optional decision can only replace an ordinary receive from a rested, eligible outfield player with a current ball sight.
It uses private rolling motion, projected teammate tracks, the perceived line, lane danger, pressure at the meeting point, turn time, windup, reach, pace and sideways acceleration.
It ranks feasible passes by preparation and flight time, stale sight and lane risk.
The receiver estimates an impact normal with the shared strike model and a hypothetical rolling ball.
He preserves the ordinary along-lane target and adjusts body motion across the lane to leave room for the boot.
The aimed point and player stay fixed while the heading can update.
The swing remains zero until the predicted loading window.
A missing sight, threat, lost outlet or change of ordinary action can end the request.
Withdrawal releases the command and leaves existing momentum and residual swing intact.
The forecast uses hand-chosen research cutoffs, including 0.60 s to consider starting and 0.45 s of teammate memory.
These are fallible estimates, not validated human response limits.
The motor and live rules are unchanged.

The player can avoid an almost reversed lane geometrically but does not know who passed.
The scorer checks sender identity separately.
It verifies the original action, player ID, aim coordinates, decision time, continuous zero-to-positive request from rest and a positive start before the contact tick.
A prepared, unspent first strike must have incident and reconstructed immediate exit speeds of at least 4 m/s.
The impact reconstruction uses the measured normal, boot speed, incident velocity and spin on a copy.
It must reproduce both the live exit speed and the remaining substep's position and velocity.
A clean next contact must be by the declared third player at least 4 m away within 3 s.
The actual velocity turn and the two measured chords both have to turn by 45 to under 135 degrees.
Earlier touches, a return to the source, simultaneous feet, frame deflections, whistles, weak taps and cancelled swings cannot qualify.
The historical band adds an incoming chord of 8 to under 16 m at 6 to under 14 m/s average speed.

## Selection and transfer

Each cell with two counts lists ordinary then optional.
A plan starts at the first changed request, even with zero requested power.
Positive means the first request with nonzero swing.
A strike here means a qualifying moving first strike before checking its destination.
A next action is a positive commanded pass, carry or shot with an actual strike.
Loss includes the next action by an opponent or an opposing award when play stops first.

| Open-play panel | Feeds | Plans | Positive | Strikes | Third player reached | Strict | In band | Target acted | Receipts | Losses | Unknowns |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Historical skid | 32 | 13 | 8 | 6 | 4 | 4 | 4 | 4 | 22 to 22 | 6 to 8 | 3 to 3 |
| Selection reference impact | 33 | 15 | 11 | 6 | 4 | 3 | 3 | 3 | 23 to 22 | 9 to 6 | 4 to 8 |
| Selection changed impact | 28 | 13 | 10 | 6 | 2 | 2 | 2 | 1 | 20 to 19 | 5 to 6 | 3 to 7 |
| Selection reference skid | 33 | 16 | 11 | 6 | 4 | 2 | 2 | 1 | 23 to 22 | 9 to 9 | 4 to 8 |
| Selection changed skid | 28 | 13 | 10 | 6 | 2 | 2 | 1 | 2 | 20 to 19 | 5 to 6 | 3 to 7 |
| Validation reference | 40 | 14 | 9 | 4 | 2 | 2 | 1 | 2 | 21 to 19 | 16 to 17 | 3 to 5 |
| Validation changed | 37 | 10 | 7 | 1 | 1 | 0 | 0 | 0 | 25 to 22 | 7 to 8 | 3 to 5 |
| Confirmation reference | 78 | 36 | 23 | 12 | 7 | 6 | 5 | 5 | 49 to 47 | 20 to 25 | 3 to 6 |
| Confirmation changed | 63 | 18 | 13 | 6 | 2 | 1 | 0 | 0 | 36 to 33 | 19 to 21 | 6 to 10 |
| Supported 3v3 | 65 | 9 | 4 | 1 | 1 | 0 | 0 | 0 | 29 to 29 | 33 to 33 | 5 to 3 |
| Changed 3v3 support | 44 | 13 | 6 | 0 | 0 | 0 | 0 | 0 | 17 to 16 | 28 to 24 | 1 to 3 |

Selection used eight seeds twice under each forecast.
The two controls matched for each opponent, including the original releases and scores.
Each forecast cost one receipt against each opponent.
The simpler immediate impact variant continued as a diagnostic because its five strict gains exceeded the four with skid.
Both failed, so ordinary play remains selected.
The subsequent groups are disjoint from selection.
The two opponent variants and multiple deliveries from one seed are dependent.
Results describe short openings and isolated alternatives.

In the real small games both sides use the live brain, support and motor.
The changed away support has range 5 and depth 0.7.
There were 153 passes in total including 44 restarts.
Two redirects and one powered return in the changed 3v3 came after restarts.
No open receipt matched the historical band.
The format gives no positive evidence of open-play transfer.

## Every validation and confirmation release

[The independent tally](audit.json) checks all declared first strikes and reproduces the selection rule.
Of 414 original positive pass episodes, 146 lacked a matching uninterrupted first strike.
An episode can start before the cutoff and finish afterward.
A release can also follow an earlier touch in the same command.
Count actual pass strikes independently.
There were 268 named, powered releases including 50 restarts.
The restart subset kept 48 receipts, produced 46 moving first strikes and zero strict gains, and raised unresolved actions from 3 to 15.
The active filter for the decision is open play.

On 218 open feeds there were 140 unchanged cases and 78 changed choices.
The most advanced recorded reasons for declining were 47 without any receive, 30 unsafe, 20 too early, 15 beyond estimated reach, 11 too late, seven excessive lateral changes, six unsighted and four contested.
These are sequence summaries of the evaluated private opportunities.
They are not mutually exclusive physical causes.
Of 78 plans, 52 emitted positive power.
Eleven missed the receipt, 43 withdrew, one was weak or late, 11 moving strikes missed their intended onward player, three reached the intended player outside the angle range, and nine qualified.
Eight of nine qualified recipients controlled or acted and seven made the next commanded strike.
The controlled player in 9880611 was away-7, but away-8 acted next.
In changed 9880601, away-10 made the first onward contact but away-6 controlled and no next action was observed within the primary window.

| Outcome on the 218 feeds | Ordinary | Option | New | Removed |
| --- | --- | --- | --- | --- |
| Named receipt | 131 | 121 | 0 | 10 |
| Historical band receipt | 89 | 82 | 1 | 8 |
| Moving first strike | 0 | 23 | 23 | 0 |
| Strict redirect | 0 | 9 | 9 | 0 |
| Strict redirect in band | 0 | 6 | 6 | 0 |
| Opponent controls first | 44 | 52 | 9 | 1 |
| Immediate loss | 62 | 71 | 11 | 2 |
| No action or stoppage within four seconds | 15 | 26 | 12 | 1 |
| Opponent acts within four seconds | 90 | 88 | 11 | 13 |
| First action or award lost on common seven-second clock | 68 | 79 | 13 | 2 |
| Opponent acts within seven seconds | 111 | 113 | 16 | 14 |

Fixing the cohort to the original 89 band receipts leaves 81 receipts, six gains with all six targets acting, immediate losses of 7 to 15 and unresolved outcomes of 1 to 10.
No newly created band entry supplied a strict gain.
The full 218 include 87 ordinary failed deliveries and 97 failures under the option.
Opponents made the first foot on 54 versus 60, the original sender on 12 versus 12 and a different teammate on 19 versus 19.
One versus five were late or contested and one each had no live foot.
Own first control fell from 156 to 140 and no observed control rose from 18 to 26.

The primary clock starts at the receipt, or release when the feed fails.
It lasts four seconds and stops at the whistle.
Neither arm was truncated before this window.
The first opposing next action rose from 61 to 70, plus one opposing award on each arm.
Allowing an earlier teammate action, 47 versus 43 opposing carries and 43 versus 45 opposing passes occurred as the first opposing action.
The longer seven-second clock starts at the common pass release and ignores the receiver's first event itself.
It still finds more losses.
The 11 new immediate losses follow four withdrawals, four misses and three wrong destinations.
Both avoided losses follow misses.
On reference 9880400 tick 81 the intended receiver finally touched at 6.47 s after release, leaving the four-second outcome unresolved.
On changed 9880603 tick 304 an opponent controlled first, home-2 recovered to act and away-11 acted within seven seconds.
A reduction in opponent actions alone cannot establish better possession.
