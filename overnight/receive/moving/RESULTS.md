# Results from the four receive proposals

## What was measured

The unit is an opening with one real, matched pass.
The runner must be the first player to make physical contact after that pass, within 2 s and before a whistle.
An actual soft touch during a zero-swing receive request is evidence of a deliberate attempt to receive.
It cannot establish that the player chose the precise rebound.
Movement requires at least 1 m/s body speed at the end of that 120 Hz contact step.
A second action requires a later decision and an aimed powered carry, pass or shot that actually strikes at 1 m/s or more within 1.25 s of the first contact.
Any other player's touch or whistle first, including a tie, prevents credit.
A good slow receipt still earns a second action.
The moving sequence requires both movement and the active second.
A stricter check requires at least 0.6 m along the aim by the first decision at least 0.30 s after that strike, with no earlier interruption.
The diagnostic control event is a proximity and relative speed label.
It never moves the ball, awards a sequence or determines the controller's action.

A same-player passive retouch before the powered second remains in the primary count.
The consecutive check requires the powered action to be the very next physical touch.
Another measure counts a rival strike or diagnostic control after the receipt before a successful second, the whistle or the deadline.
Only the first such event is classified.
A rival getting to the pass first is recorded separately.
A slide flag means at least 0.20 m of measured boot travel over 0.20 s with less than 0.10 m of body displacement.
A separate stall flag checks the same body limit after a moving receipt.
Each is a screening rule.
A player can pivot and move the effective contact point without physically sliding.

One observation every 0.05 s precedes six physical steps.
Trajectory and event times remain separate.
The later sample is at the first physical step ending at least 0.20 s after contact.
The arrival window uses frame displacements 0.60 to 0.20 s before contact and keeps the stricter 0.8 s delivery threshold separate.
See [the locked protocol](PROTOCOL.md), [controller selection](FREEZE.md), [the source notes](SOURCES.md) and [paired plays](PLAY.md).

## Development

Each method had 912 paired attempts against an unchanged, saved baseline.
The first two panels below are the primary comparisons.
These counts include every relevant opening, with misses, interventions and failed follow-ups.
Gains and losses compare the same seed, approach, sign and physical scenario against default.
Two rotational copies do not provide two independent observations.

| Kickoff against a closing marker, 128 attempts | Hits | Moving | All second actions | Moving sequences | Gained / lost | Directed moving | Consecutive moving | Rival control or strike | Slides |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Default | 124 | 66 | 104 | 46 | - | 28 | 18 | 10 | 2 |
| 4. Adjust lateral drift for turned reach | 124 | 66 | 108 | 50 | 10 / 6 | 40 | 22 | 4 | 2 |
| 5. Yield one boot length along the pass | 124 | 124 | 110 | 110 | 70 / 6 | 28 | 2 | 4 | 0 |
| 6. Direct that step behind a visible outlet | 124 | 124 | 28 | 28 | 10 / 28 | 10 | 0 | 22 | 0 |
| 7. Fade the extra travel as arrival nears | 124 | 124 | 88 | 88 | 52 / 10 | 16 | 0 | 22 | 0 |

| Independent kick-ins with pressure, 192 attempts | Hits | Moving | All second actions | Moving sequences | Gained / lost | Directed moving | Consecutive moving | Rival control or strike | Slides |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Default | 192 | 32 | 130 | 12 | - | 4 | 0 | 24 | 6 |
| 4. Drift | 192 | 32 | 132 | 12 | 0 / 0 | 6 | 0 | 24 | 8 |
| 5. Travel | 178 | 178 | 44 | 44 | 34 / 2 | 36 | 0 | 12 | 0 |
| 6. Outlet | 184 | 182 | 22 | 20 | 20 / 12 | 14 | 2 | 8 | 2 |
| 7. Taper | 180 | 180 | 40 | 40 | 30 / 2 | 28 | 0 | 2 | 0 |

Round 4 turned five distinct kickoff starts into wins and lost three.
It did not change who made a moving receipt.
The kick-in slide count rose by a mirrored pair.
Round 5 drove body speed at kickoff contact from 1.32 to 2.97 m/s and travel in the first 1.2 s from 2.10 to 2.60 m.
That looks useful under the primary count, but 108 of its 110 successes involved further passive impulses before the powered action.
Including slow receipts, directed second actions fell from 86 to 28 on kickoffs and from 116 to 36 on kick-ins.
The latter comparison gained 16 second actions and lost 102.
Fourteen opponents reached the delivery first.
The number of second actions with a retreating marker fell from 48/48 to 8/48.
Fewer observed rival events after a receipt cannot compensate for those lost contacts and failed actions.

Round 6 changed direction alone against movement in round 5.
It gained two moving sequences and lost 84 on kickoffs.
On kick-ins it gained 14 and lost 38.
Only the separately reversed outlet improved from 8 to 10 of 48, with four gains and two losses.
The cue is a projection of the nearest currently visible and eligible teammate.
No target is sent to the passer or guaranteed to be the runner's later choice.
Round 7 changed the length of round 5's extra movement only.
It improved the distant-marker kick-in group from 20 to 32 with 12 gains and no losses, while close kickoffs fell from 110 to 88 with eight gains and 30 losses.
Every extra-movement proposal lost real second actions in the independent pressure test.

| Other controls, moving sequences | Attempts | Default | Drift | Travel | Outlet | Taper |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Kickoff with all opponents far away | 128 | 40 | 50 | 66 | 50 | 78 |
| Hard overlead | 128 | 0 | 0 | 0 | 0 | 0 |
| Kick-in with distant marker | 48 | 32 | 32 | 20 | 8 | 32 |
| Kick-in with three alternative initial velocities | 144 | 2 | 2 | 48 | 18 | 34 |
| Marker hidden from receiver | 48 | 18 | 18 | 10 | 2 | 6 |
| Third teammate on opposite side | 48 | 0 | 0 | 8 | 10 | 8 |
| Third teammate removed from sight | 48 | 0 | 0 | 2 | 2 | 6 |

The hard overlead produced 58 opponent-first events and 70 misses.
All first events were unchanged and no designated runner got the ball.
Nearby opposition remained autonomous in every other setting.
The distant cases retain legal opponents so the referee can restart after an exit.
The isolated kickoff and the distant kick-in are different geometries.

## Fresh starts after the freeze

Only drift went forward as a falsification check.
Each comparison kept the kick, opponent policy and on-field circumstances the same across arms.
No future action or target was used to intervene.
The independent panel also changed proximity, marker speed and delivery speed together, so it tests robustness to a harder setting.
It does not identify their individual effects.

| Panel | Attempts | Hits in both | Moving in both | Second actions before / after | Moving sequences before / after | Gained / lost | Directed moving before / after | Rival outcome before / after | Slides before / after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Closing kickoff | 128 | 112 | 68 | 76 / 86 | 32 / 42 | 10 / 0 | 22 / 30 | 8 / 8 | 4 / 2 |
| Isolated kickoff | 128 | 86 | 54 | 62 / 70 | 34 / 42 | 8 / 0 | 24 / 34 | 0 / 0 | 6 / 6 |
| Hard overlead | 128 | 0 | 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| Changed kick-in pressure | 256 | 240 | 78 | 148 / 152 | 24 / 24 | 0 / 0 | 6 / 6 | 44 / 44 | 6 / 6 |
| Distant kick-in | 64 | 64 | 58 | 54 / 54 | 48 / 48 | 2 / 2 | 48 / 48 | 0 / 0 | 0 / 0 |
| Alternative initial velocities | 192 | 160 | 64 | 122 / 124 | 32 / 34 | 2 / 0 | 20 / 24 | 6 / 6 | 14 / 14 |
| Marker hidden | 64 | 62 | 58 | 38 / 38 | 34 / 34 | 0 / 0 | 24 / 24 | 16 / 18 | 0 / 0 |
| Opposite outlet | 64 | 60 | 26 | 18 / 20 | 6 / 6 | 0 / 0 | 4 / 4 | 14 / 14 | 6 / 6 |
| Third teammate hidden | 64 | 60 | 28 | 18 / 20 | 6 / 6 | 0 / 0 | 4 / 4 | 14 / 16 | 0 / 0 |

The 10 new closing kickoff successes were five independent seed gains on both rotations.
The stricter moving check gained ten and lost two.
Consecutive moving sequences rose from 8 to 22.
Fresh, directed sequences excluding slides and stalls rose from 20 to 28.
Every moving sequence had an aim selected after first contact.
Rival interventions fell from 14 to 10 but four new rival control-or-strike events replaced four old ones.
The first such event was a strike in six cases versus zero.
There were two stalls in each arm.
The hard overlead gave 64 opponent firsts and 64 misses, all unchanged.
Four isolated first contacts were not zero-swing receives.
The changed kick-in test had two fewer rival interventions, 56 to 54, and two new rival outcomes replaced two old ones.
No moving sequence led directly to the powered touch without a same-runner retouch there.

### Starting range and direction

The kick-in uses one physical seven-decision run-up for the taker and the engine restart for the ball.
The other five players begin on the final pre-release decision.
Their positions are initial conditions.
No live player or ball is moved into place.
The four pressure variants start at the same defender distance to numerical tolerance per seed.
The starting defender velocity along the line toward the runner is +3, 0, -3 or +3 m/s on the opposite side in development, then +3.5, 0, -3.5 or +3.5 in validation.
These describe initial conditions, not fixed movement after kickoff.
The original mean range was 4.492 m.
The fresh mean was 3.574 m.
The release is about 0.00746 s later, so the actual gaps are not exactly equal by contact.

| Fresh kick-in variant, 64 each | Release gap m | Opponent first | Moving | Second actions before / after | Moving sequences before / after | Rival outcomes before / after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Approaching | 3.549 | 4 | 28 | 44 / 44 | 12 / 12 | 14 / 16 |
| Crossing | 3.575 | 0 | 0 | 28 / 32 | 0 / 0 | 2 / 0 |
| Retreating | 3.600 | 0 | 0 | 62 / 62 | 0 / 0 | 0 / 0 |
| Approaching from other side | 3.548 | 12 | 50 | 14 / 14 | 12 / 12 | 28 / 28 |

All four extra second actions under changed pressure came on slow receipts against the crossing defender.
None of the 12 moving successes on the opposite-side challenge cleared the directed test.
With the closing defender unchanged, adding initial speed down the lane to cross-lane movement gave 16/64 moving sequences in both arms.
Reversing that component gave 4/64 each.
Removing the cross-lane component while retaining forward speed gave 12 to 14.
Those are initial velocities, not achieved travel directions.

### Travel and timing

All values below are means in metres, m/s and seconds.
Ball-in is the pre-contact substep speed and ball-out is the event speed.
Gap, speed and ball travel at 0.20 s here exclude an intervening player and use 112 kickoff and 212 kick-in contacts per arm.
The general group files also include contested windows and flag them in the rows.
The delay is conditional on actually completing a second action.
Whole-run travel covers every matched opening over the same first 1.2 seconds.

| Panel | Body at touch | Ball in | Ball out | Gap at 0.2 | Speed at 0.2 | Ball travel at 0.2 | Delay to second | Runner travel |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Closing default | 1.481 | 6.937 | 1.268 | 0.676 | 1.245 | 0.192 | 0.267 | 2.255 |
| Closing drift | 1.479 | 6.941 | 1.299 | 0.668 | 1.498 | 0.173 | 0.248 | 2.258 |
| Changed pressure default | 0.941 | 8.605 | 1.173 | 0.736 | 0.589 | 0.169 | 0.831 | 1.802 |
| Changed pressure drift | 0.941 | 8.605 | 1.175 | 0.737 | 0.593 | 0.170 | 0.843 | 1.805 |

The contact positions and exact event time are available in the traces.
For the repeated rows the gap at first contact uses the first end-of-step body sample and event position, with substep back-projection also stored for the runner.
Movement gains did not come from slowing the whole side.
Only one runner's receive request could change in the paired drill.

### Failures by side and angle

| Fresh panel | Attempts each arm | Moving sequences before / after | Slow successes | Intervening foot | No second by deadline | Pass missed or intercepted first |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Closing team 0 | 64 | 16 / 21 | 22 / 22 | 7 / 5 | 11 / 8 | 8 / 8 |
| Closing team 1 | 64 | 16 / 21 | 22 / 22 | 7 / 5 | 11 / 8 | 8 / 8 |
| Changed pressure team 0 | 128 | 12 / 12 | 62 / 64 | 28 / 27 | 18 / 17 | 8 / 8 |
| Changed pressure team 1 | 128 | 12 / 12 | 62 / 64 | 28 / 27 | 18 / 17 | 8 / 8 |

Negative and positive kickoff entries respectively went from 16 to 22 and 16 to 20 of 64.
The original 34 versus 12 imbalance was not stable even in the new baseline.
Changed kick-in pressure stayed at 14 and 10 of 128 by angle.
All categorical decisions mirrored across the paired lab setups.
This is not evidence of left- or right-foot skill.
Every row is retained in [held.json.gz](held.json.gz), with changed individual outcomes and example seeds in [cases-held.json](cases-held.json).

### Private evidence and transfer limits

Sixteen raw-velocity perturbations left every view and full replay unchanged.
In 64 hidden marker changes and 64 hidden outlet changes no request changed before the runner received new evidence.
The two private views were identical up to tick 2, despite different true defender or outlet states.
The requests first differed at reveal in 12 marker and 16 outlet trials, later in 52 and 48.
Hiding the named outlet alone gave 46 identical grades in 48 matched comparisons of travel and outlet.
On both rotations of 9862210 the original taker became eligible in private belief at tick 21.
The marker was near the ball at 1.050 s and made the first actual contact at 1.065570 s.
The passer was visible and the restriction estimate had already cleared.
Those differences affected travel, with the same first contact and no sequence.
Hiding all teammates in a separate sensor-only test gave 48 identical full replays.
See [alternative cue evidence](other-cue.json) and [all control records](controls.json.gz).

The external [arrival notes](../../receipts/arrival-notes.md) found five following and 111 opposite runs in 230 eligible simulated openings, compared with 238 and 153 in 1,295 tracked arrivals.
The development closing drill had just 22 eligible arrivals under the original duration, distance and speed screens, with ten following, two slow and ten oblique.
Fifty-six of its 124 contacts lacked even the full pre-touch window.
On fresh closing kickoffs 24 of 112 qualified, with 18 following, two slow and four oblique in both arms.
No changed pressure contact lasted 0.8 s on the way in.
Of 240 there, 162 lacked the full window and the other 78 were oblique.
These short runs test a mechanism and cannot estimate real-world incidence.

The autonomous controls used the standard opening team and ordinary decisions at both sizes.
Each matched first pass left the full cutoff window within eight seconds.
All unmodified frames and events matched the stock entry points, and all 24 first kicks matched their paired arm.
At least one proposed facing differed before the first contact in each game.
Standard 3v3 held one moving sequence and nine second actions in 12 starts in both arms.
Team 0 produced zero moving sequences, four slow successes and two interruptions.
Team 1 produced one moving sequence, four slow successes and one interruption.
Real 11v11 held six moving sequences and six second actions in 12 starts in both arms.
All six team 0 openings produced a moving pass and all six team 1 openings failed to strike again in time.
That side split also changes roster and plan.
It does not identify the cause.
The latter check uses the 20 Hz body sample following the event.
Every successful receiver was at least 1.66 m/s then and every unsuccessful one below 0.50.
The [3v3](three.json) and [11v11](eleven.json) records include every event and all proposed heading changes.
These prefixes cover ordinary execution and do not measure match-level effectiveness.
