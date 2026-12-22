# What one support decision changed

## Where the opportunity appeared

The [earlier mechanical comparison](../validation/acceptance/PANEL-RESULTS.md) found no contact by the affected player during the next 50 ms.
A player preparing to receive often has no reachable ball in those 50 ms.
Here the player was followed through an actual kick, first contact and subsequent play.
The tests change the sign of one private comparison before local offers are resolved, then let all 22 controllers run normally.
Every comparison below runs from the opening in both arms.
The order throughout is old comparison to corrected comparison, with the rest of Joint identical.

The [protocol](PROTOCOL.md) and [frozen case list](frozen.json) separate development examples from the fresh check.
The primary test had 36 seeded geometries, each played against two plans in both directions.
The passer was free to act, making 84 carries and 60 physical directed passes.
On those 60 passes the first player was home-9 on 36 and away-6 on 24.
That denominator includes every unexposed pass.

| Stage | With second crossing opponent | With closing marker alone | Total |
| --- | ---: | ---: | ---: |
| Contexts | 96 | 48 | 144 |
| Directed passes to home-9 | 36 | 24 | 60 |
| Active request observations | 272 | 180 | 452 |
| False checks masked by offers | 82 | 40 | 122 |
| Unmasked false checks | 22 | 6 | 28 |
| Unmasked with required observations | 18 | 6 | 24 |
| First qualifying decision per start | 12 | 6 | 18 |
| Changed movement on the same kick | 8 | 6 | 14 |
| Distinct exposed geometries with changed movement | 2 | 2 | 4 |
| Exclusive first runner contacts in each arm | 0 | 6 | 6 |
| Opponent first contacts in each arm | 8 | 0 | 8 |

The first 48 crossings yielded no intervention at all.
Their 40 false checks were hidden by offers.
Of all 452 active ticks, 330 had offers, including offers when the sign was already right.
Across all 18 selected comparisons the area lay exactly on the one metre cushion when calculated from binary64 inputs as rational numbers.
The old world coordinate rounded just beyond it.
The tactical tolerance could tighten from 2 m to 0.6 m even though the exact margin was met.
On all four repetitions of 9898415 only the support explanation changed.
Their later frames, steps and events matched exactly.
The [case ledger](cases.csv) includes those, unexposed starts and all carries.
See [reporting corrections](CORRECTIONS.md) for the request identity column.

## The same kick and different movement

Home-8 chose the pass and began requesting a powered swing at tick 0 in each primary pair.
Home-9 still had a live support order at tick 1, 0.05 s, before an offer could override this comparison.
The runner had a current ball and 8 to 9 fresh opponents, including 7 to 8 whose observed positions changed over consecutive decisions.
Away-4 closed by 0.103 to 0.299 m over those observations.
The match received the player's own private view.
The experiment read the passer's choice and the physical state outside the decision to match the two runs.

In all 14 changed movements, both body and boot first differed on the next physical update, 8.33 ms later.
At 50 ms the body positions differed by 1.22 to 2.62 cm, with a median of 1.89 cm.
Away-4 was the first other player whose command differed, at tick 2.
Both commands still said cover.
The strike came 0.278 to 0.349 s after the intervention.
All 14 used the original uninterrupted request with identical strike data in both arms, including the passer, choice, step, fraction, incident velocity, position, speed and velocity at step end.
No recorded ball difference preceded the first subsequent contact.
There was no collision with the runner during the original flight.

In eight cases away-6 intercepted early.
On the corrected path, the smallest sampled gap between home-9's boot and the edge of contact before those interceptions was 7.40 to 8.09 m.
These were clear losses of the race.
Six interceptions led to opponent control inside 1.5 s, four to an opponent strike, unchanged by the comparison.
On the other two the first later control was home-8's.
A first interception does not itself establish retained possession.

In six cases home-9 reached the pass 0.974 to 1.060 s after the kick on the corrected path.
The first touch was earlier twice by about 0.329 ms and later four times by about 3.79 or 9.84 ms.
At the last decision before those touches the nearest opponent was 3.25 to 4.90 m away.
Thus the constructions had real observed closing pressure at the decision but seldom a close contest at the foot.
The last 50 ms of a run and the first 50 ms of a support order answer different questions.

## Outcomes by plan and end

Each row below starts with 36 contexts and 15 directed kicks.
The denominator for football outcomes is the number of pairs with a changed movement and an identical kick.
The contexts share the same 36 underlying geometries.

| Opponent and direction | Matched | Runner first | Engine control | Fresh action by 1.5 s | Opponent control | Runner bump in 5 s |
| --- | ---: | --- | --- | --- | --- | --- |
| Reference, normal | 3 | 1 to 1 | 0 to 1 | 0 to 0 | 1 to 1 | 0 to 1 |
| Reference, reversed | 3 | 1 to 1 | 0 to 1 | 0 to 0 | 1 to 1 | 0 to 1 |
| Compact, normal | 4 | 2 to 2 | 2 to 2 | 1 to 1 | 2 to 2 | 1 to 2 |
| Compact, reversed | 4 | 2 to 2 | 2 to 2 | 1 to 1 | 2 to 2 | 1 to 2 |
| All | 14 | 6 to 6 | 4 to 6 | 2 to 2 | 6 to 6 | 2 to 6 |

Compact changes the opponent's roles to the possession plan, its line to -3 m and its press to 0.35.
Roster profiles remain unchanged.
The attack direction rotates both ends by 180 degrees.
The same starting bodies, ball and boots produced different opponent commands and motion in all 72 primary plan comparisons.
All six comparisons that had physical exposure under both plans also had different positions of fresh opponents in the runner's view, including away-4.
Switching plans changed the first actor at 9898400 and 9898410 in both directions.
Those four changes compare opposing plans, outside the one-decision effect.

### Credit and time

The first physical touch or strike after release must be by the runner alone within 2.5 s.
A simultaneous winner, another player's earlier touch, or a whistle does not qualify.
The first touch is credited from the contact solver.
Proximity never gives a touch.
The engine logs control after a prior touch and 0.2 s of sustained closeness and low relative speed.
It has no physical effect on the ball.
The fresh action requires a carry, pass or shot selected after first contact and actually powered before any other player touches or play stops.
Both fresh actions by 1.5 s also had prior control in each arm.
There were no shared firsts, intervening whistles or censored 1, 1.5 or 2 s action windows in the matched set.
By 1 s the counts were 2 to 2.
By 1.5 s they were 2 to 2.
By 2 s they were 4 to 6.
All six eventually executed a fresh action in both arms by the five-second endpoint.

### Later changes worth testing independently

The [full five-second follow-up](follow.json) is an exploratory analysis of the existing ledger.
After the six first receptions the first different player to touch was a teammate in 2 old and 6 corrected runs.
The four changes represent two openings, each mirrored.
A later contact may depend on multiple subsequent decisions by either team.
A teammate touching once does not establish possession or a better match outcome.

| Opening and plan | The runner's next play after his first touch | First different player after that touch | Body contact |
| --- | --- | --- | --- |
| 9898427 compact | Pass after 0.852 s to pass after 0.793 s | Away-7 to home-10 | Both bumped away-8 after release. |
| 9898429 reference | Pass after 2.139 s to pass after 1.731 s | Away-2 to home-8 | Only corrected bumped away-6. |
| 9898429 compact | Carry after 1.909 s to pass after 1.756 s | Home-10 to home-8 | Only corrected bumped away-10. |

In 9898427, away-7 controlled the old follow-up.
On the corrected path home-10 touched and subsequently struck the ball, without an intervening control event.
In 9898429 against reference, engine control arrived 1.916 s after receipt with the old sign and 0.206 s with the correction.
This one mirrored opening accounts for both additional controls inside 1.5 s and both additional strikes inside 2 s.
Home-8 controlled the corrected follow-up in both directions, but only the reversed run still showed control at 5 s.
All four additional collisions came from 9898429.
They occurred after the first fresh action.
A bump here is an actual change of velocity imposed by the body solver.
This experiment cannot measure injury or full-match safety.
The [paired trajectories and event summaries](pairs.json) and [audit](audit.json) keep all actor changes and nearby clocks.

## Why a moving pass rarely overlapped the call

The first twelve post-strike readings stop at the next physical impulse or whistle.
In the 60 primary deliveries this yielded 580 readings.
Of these, 554 were receive, six press, nine unchanged support and nine false checks hidden by offers.
Only two unmasked false checks remained.
Neither met the required moving-marker sight condition.

In the separate 32-start timing challenge, 20 actual passes followed a 1.005 m approach.
They left about 3.875 ms of travel before the next decision.
All 20 first readings were still support, with absolute private longitudinal speed 0.753 to 0.934 m/s.
Of 146 post-strike readings, 124 were receive, two press, 14 masked and six unchanged.
There was no eligible paired comparison.
Four deliveries reached home-9 and 16 went first to away-6.
A zero opportunity count cannot estimate an effect.
The earlier [timing trial](phase.json) also kept all 12 first readings at support after a late kick, compared with 12 receive decisions after 33.282 ms of motion from a shorter approach.

One earlier development case did expose the exact call on a rolling pass.
In [9898322](rolling.json), home-8 actually struck at 0.335547215 s, step 40 plus fraction 0.265665777.
At tick 7, 0.35 s, the physical forward velocity was 10.035 m/s.
The runner's fresh private estimate was 2.915 m/s after seeing only 14.45 ms of travel in the last 50 ms.
The estimated ally distance was also just 0.748 m.
Both observations matter because the travelling gate requires forward velocity over 3 m/s and ally distance over 2 m.
The previous and current distances to the freshly visible away-4 were 4.069 and 3.858 m.
All ten observed opponents had moved.
The switch changed the next body position by 1.3125 cm.
At 0.40 s the player changed to receive.
Away-6 got there first at 0.610588893 s on both arms, step 73 plus fraction 0.270667176.
The runner's separation between paths had reached 10.45 cm before that interception.
The first sampled ball difference came later at 2.18333 s.
A subsequent strike by home-9 at 4.13248 s in the corrected path followed multiple other players' touches.
Crediting that as his receipt would invert the result.

## One continuous game example

These are public game kickoffs from the simulator, with no edited starting positions.
They are separate from the constructed openings and are not recordings of real-world football.
Both teams could supply the passer and target.
The first 15 s of each 20 s opening were eligible.
A public, uninstrumented match gave the same game output in each case.

| Set | Open powered pass choices | Active observations | Unmasked false checks | Open directed strikes | After-strike observations | Exposed after strike |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Earlier four kickoffs | 21 | 124 | 3 | 13 | 131 | 0 |
| Fresh four kickoffs | 16 | 81 | 0 | 10 | 120 | 0 |

The [earlier screen](kickoff.json) found those three readings in two distinct requests in the same opening, 9898367, with reversed ends and the compact plan.
The [two independent replays](recommit.json) restart from the same kickoff and each switch just one reading.
The first choice at 207 began its powered request at 209.
The switch at 213 displaced away-9 by 1.101 micrometres after 50 ms.
Neither path struck under that choice.
The later kick belonged to choice 216 and is not credited to 207.

On the second commitment, away-10 chose at 216 and began the powered request at 218.
At that decision, 10.90 s, away-9 saw home-2, home-6 and home-7 closing.
Home-6 was the nearest player on the other side, 6.193 m away and current.
Home-10 was the actual closest opponent by the time the pass arrived.
The [snapshots and physical ledger](detail.json) record the distinction.

| Event | Old comparison | Corrected comparison |
| --- | ---: | ---: |
| Away-10 pass, step 1330 plus fraction 0.572801134 | 11.088106676 s | 11.088106676 s |
| Away-9 first touch, step 1511 | 12.596981002 s | 12.596980787 s |
| Body contact with home-10, step 1515 | 12.625 s step start | 12.625 s step start |
| Away-9 engine control | 12.925 s | 12.925 s |
| Away-9 next pass, chosen at tick 253 | 13.814984238 s | 13.814984436 s |
| Away-6 next touch | 14.999514891 s | 14.999515338 s |
| Away-6 engine control | 15.2 s | 15.2 s |

The runner first moved differently at 10.91667 s.
After 50 ms the bodies were 0.873 micrometres apart.
The largest displacement before contact was 12.72 micrometres.
The previous decision's separation from home-10 fell from 1.083 m at tick 250 to 0.9002 m at tick 251.
Home-10 was absent from away-9's private view on both ticks and on tick 252.
The bump came after the touch.
The corrected touch arrived 0.215 microseconds earlier.
Both arms led to the same first receiver, control and next recipient.
This is one retrospectively identified opportunity under real simulated pressure.
It shows the overlap is possible.

The four [fresh games](ordinary.json.gz) had 14 physical passes, including four restarts.
Their 16 open targeted choices had 49 offer ticks, five valid checks, two cover ticks and no exposed false check.
The ten open directed strikes produced eight target first contacts, seven engine controls and five fresh actions.
No qualifying intervention arose, leaving the comparison unestimated on those ordinary starts.

## Falsification and exclusions

The [feedback log](feedback.json) records the initial trial and each subsequent challenge.
The initial trial had one unmasked decision at tick zero, with no measured marker velocity yet.
The two-sighting requirement was added before the later runs.
In the [sprint case 9898309](sprint.json) neither path achieved control within 1.5 s, although both did about 1.597 s after first contact.
In the [earlier crossing case 9898313](action-9898313.json) the apparent action gain was absent at 1 s and 2 s.
At 1.5 s only the corrected carry qualified.
Away-4 then struck at 3.878 s and controlled at 4.767 s.
The old follow-up pass remained unresolved at 5 s.

In the [fresh negative controls](controls.json.gz), an active offer superseded the same false check on nine eligible starts, four reversed.
On three eligible genuine excesses, one reversed, both versions kept the tight check.
Those areas were 4.186 to 8.514 m beyond the cushion under the +16 m instruction.
All twelve comparisons matched across every observed frame, step and event.
The other three masked layouts and nine excess layouts offered no eligible switch.
All twelve disabled-line runs had no usable line and matched the clean path.
The [independent arithmetic](audit.py) also checked the earlier development signs.
The measure is limited to positive role depths.
It leaves the known negative-depth issue outside scope.

[9860124](historical-9860124.json) is an archived 2v1 version counterexample, never simulated in this study.
The fifth touch was at 4.049441405 s on stock and 4.050052232 s on Joint, on opposite sides of the 4.05 s decision.
Stock showed home-7 control at tick 85 and Joint still had no control at tick 120 in both directions.
All six earlier neighboring labels were retained.
The original archive hash and exact two histories are preserved.
The whole-version comparison cannot identify the effect of this single support check.
