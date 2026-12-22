# What happened on the pitch

## The original deliveries

[The archived event comparison](archive.py) checked the original run digests before extracting two short prefixes at the original precision.
The 83167 opening through 48 seconds matched [134 events](archive-83167.json).
The 2201 opening through 72 seconds matched [150 events](archive-2201.json).
Both complete observation windows, all 52,844 private views and requests and the normal game samples were hashed before the hook.
[Original](original.json) and [default](default.json) are byte identical.
The test also compared the actual incoming observations, choices, targets and release and touch times with the saved receipt routes.
It verified the original delivery archive SHA for each seed.
A direct 11v11 match and the instrumented first period agreed with the pre-edit sample and view hashes.
The ordinary opt-in also matched a direct game on a changed, reversed opening.

[Home 7](83167-home-7-stock.json) was moving at 1.465 m/s over the preceding 0.4 s, with 1.381 m/s along the actual launch velocity.
At 872 his instantaneous component was only +0.1425 m/s.
At 873 it was already -0.0022 m/s, before the new race request.
His tick 873 sight estimated velocity (8.4854, 0.8182) m/s after a kick partway through the preceding 50 ms.
The next sight gave (14.4209, 1.3905) m/s.
The observer uses differences of sighted positions.
He never received true ball speed or spin.
The initial short measurement and braking precede the first wait.
These observations alone cannot assign their separate causal effects.

| Home 7 tick | Request | Requested metres along that sighted pass | Recorded body travel on the event chord in m |
| ---: | --- | ---: | ---: |
| 872 | Support | 0.000 | 0.000 |
| 873 | Race | -8.023 | +0.001 |
| 874 | Wait | -1.552 | -0.012 |
| 880 | Wait | -1.370 | -0.387 |
| 890 | Wait | -0.913 | -1.965 |
| 900 | Wait | -0.328 | -3.161 |
| 908 | Wait | -0.121 | -3.479 |
| 910 | Race | +0.735 | -3.508 |

The historical chord uses the two actual event positions and the player's preceding whole frames.
The paired study fixes the initial ball velocity direction after the release substep and interpolates the runner at each physical impact.
This gives -3.505 m for the same delivery.
The event chord never enters a controller.
The independent free ball crossed the release plane at 46.190157 s, 1.906 m to the side.
The comparison begins at the end of the release substep and has zero recorded XY error on 228 physical samples before contact.

| Same kick at 43.621220 s | Changed waits | Travel in m | First hit in s | Body speed in m/s | Ball speed out in m/s | Next deliberate play by 47.621220 s |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| [Stock](anchors-restore.json) | 0 | -3.505 | 45.521590 | 0.266 | 0.744 | None |
| [Slowing time only](anchors-clock.json) | 43 | -0.867 | 45.938769 | 0.019 | 0.911 | Home 7 at 47.303166 |
| [Nominal reach only](anchors-boot.json) | 36 | -3.069 | 45.587992 | 0.782 | 0.524 | None |
| [Both terms](anchors-both.json) | 45 | -0.021 | 46.081049 | 0.977 | 0.593 | None |
| [Locked step](anchors-step.json) | 0 | -3.505 | 45.521590 | 0.266 | 0.744 | None |

All five reached Home 7 first.
The timing change declined one additional unreachable target.
The combined proposal erased longitudinal drift while the runner adjusted sideways.
He nearly stopped from ticks 910 through 918 and raced again before impact.
One swing missed and a second was still open at the cutoff.
Stock and the reach-only proposal missed one swing each.
A runner travelling less distance backward can still arrive too slowly to continue.

[Away 6](clips/2201-away-6.json) received Away 11's pass at 6.050787 s in tick 121 after a 4.715342 s kick at tick 94.
He made 26 race requests and only one wait, at tick 96, for 0.813 m back.
The return was 1.436 m by the chord and 1.462 m by the launch axis.
Free flight crossed almost 3.991 m aside.
The later meeting lost its pressure margin against Home 10 by 0.164 s and both timing variants declined.
The reach-only variant changed one request, touched at 6.050761 s and retained the next strike at 8.059167 s compared with 8.059232 s originally.
The frozen proposal preserved the original check.
The physical Home 10 closed from about 8.19 m at release to 1.30 m at the last decision before touch.
His true location was never substituted for a private track.

[Away 8](clips/2201-away-8.json) checked back on 19 race requests, without waiting, after a pass intended for Away 9 at 67.760577 s.
He arrived at 68.877711 s moving at 2.335 m/s and played again at 70.723641 s.
The ball with no intervening bodies stopped 2.528688 m short using the original whole-frame position and contact chord.
It stopped 2.968133 m short using the fractional origin and launch velocity.
[The separate stop test](stop.tap) recovered both distances from the same stopped position and checked actual pre-touch positions.
This preserves a useful interception by a different teammate.
It cannot count as a hit for the named receiver.

## What the experiment changed

The 11v11 squad supplies an existing profile to makeBrain and enables timed routes.
The original settle gate uses receptionTime for a stationary body, tests arrival at roll(time), checks recent rival access and then sends a 0.5 m shift to the motor.
The probe can replace only that last body destination.
The original gaze, turn, facing, support, lead, power, action priority, race and keeper logic are intact.
The experiment cannot choose the pass or alter the ball.

For these positive-gap, rolling, unclipped waits let v be the measured ball speed.
Let g be the along-pass distance from ball to body, less the nominal 0.40 m boot offset and 0.21 m contact gap.
Stock uses t = g / v, then travels v t - 0.75 t squared in the shared private roll.
Its along-line target relative to the body is therefore 0.50 - 0.61 - 0.75 t squared metres.
This is the observed direction error in the request.
The identity does not extend unchanged to passed planes, stopped forecasts or field clipping.

Clock inverts the shared roll to that plane by bounded bisection out to the existing 2.1 s pursuit horizon.
Boot uses the original point and converts to the nominal body centre once.
Both applies the two terms once each.
Run adds one existing approach interval of positive projected velocity, including zero continuation when already checking.
Moving keeps the stock request for nonpositive projected speed.
Lane also rejects earlier rival access along the track using the existing intercept search.
Step further requires the zero-reach body arrival bound to fit both the ball crossing and one 0.25 s motor interval.
The estimate models acceleration and speed along the displacement and is optimistic for a rotating, laterally moving body.
It cannot guarantee an oriented boot contact.

Each later point needs body access and positive time remaining against every rival in the private estimate after allowing one braking interval and track age.
A free-looking endpoint alone cannot establish safety.
The original gate still requires a recent opponent sight.
A stale ball, short stop, unreachable point, line crossing, pressure or failed stride cannot force a step.
A decline leaves the existing wait or race intact.
The controller sees no seed, teammate intent, future position, authoritative distance, off-camera opponent or classifier.
Remembered observations may still affect a rival estimate.

## Sequential challenges

These [rounds](feedback.json) started with a failing request test and a preregistered control.
Only the assigned receiver could change after the actual release decision on paired runs.
This assignment ends on that player's sensed touch or a restart.
A rival first contact need not be sensed by the runner.
The early broad variants sometimes kept changing requests after a different player's first contact.
The launch and all preceding events are identical.
Any subsequent result is the effect of that whole post-release policy.

| Trials | Launches | Changed launches | Changed requests before first hit | Named first | Rival first | Team next | Gifts | Unresolved | Back at least 1 m | Useful gains |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Development original | 70 | 0 | 0 | 45 | 14 | 45 | 2 | 13 | 35 | 1 |
| [Both](development-both.json) | 70 | 40 | 582 | 43 | 16 | 44 | 1 | 13 | 23 | 1 |
| [Run](development-run.json) | 70 | 40 | 581 | 43 | 16 | 42 | 1 | 15 | 23 | 2 |
| [Moving](development-moving.json) | 70 | 14 | 253 | 45 | 14 | 43 | 3 | 14 | 29 | 2 |
| [Lane](development-lane.json) | 70 | 14 | 243 | 45 | 14 | 44 | 3 | 13 | 29 | 2 |
| [Step](development-step.json) | 70 | 4 | 44 | 45 | 14 | 45 | 2 | 13 | 34 | 2 |
| Selection original | 60 | 0 | 0 | 42 | 10 | 34 | 5 | 10 | 32 | 1 |
| [Lane](selection-lane.json) | 60 | 11 | 174 | 42 | 10 | 31 | 4 | 14 | 27 | 1 |
| [Step](selection-step.json) | 60 | 2 | 32 | 42 | 10 | 33 | 5 | 11 | 31 | 1 |

Development used 9886000 through 9886007, including 10 restart passes.
Selection used 9886200 through 9886207, including 11 restarts.
Every start supplied all pass strikes before 32 s, including weak contacts and returns to the passer.
The second pair of each four starts reversed ends.
Both and run also made 36 and 35 later changes respectively.
Selection lane made 40 later changes.
Step made none after first contact in any paired panel.
Both shortlisted options had 87 named contacts, 24 rival firsts, seven gifts and three useful gains across the same 130 releases.
Step left 24 next plays unresolved against 27 for lane and actually triggered.
It was the prespecified diagnostic choice.
Losing a next play in selection already barred acceptance.

### Failures worth keeping

- [9886006 event 28](clips/9886006-28.json) is the strongest warning against a blanket correction.
  Away 7 touched at 18.772360 s and carried at 20.333480 s originally.
  Under run, Home 3 appeared at tick 367 only about 0.66 m away.
  He intercepted at 19.090995 s and passed at 20.361211 s.
  [9886001 event 53](clips/9886001-53.json) also lost first contact, to Away 9, before Home 10 recovered.
- [9886006 event 40](clips/9886006-40.json) still failed after the lane veto.
  Four changes delayed Away 2's contact by 0.329 ms, with ball exit speed rising from 0.623 to 0.975 m/s.
  Stock carried at 25.397514 s.
  The alternative logged control at 25.175 s, then Home 11 touched at 25.343860 s and carried at 25.874935 s.
  A 2.70 m body correction needed at least 0.686 s, well over the proposed motor interval.
  That finding motivated the stride check.
- [9886200 event 7](clips/9886200-7.json) defeated even the shorter step.
  Home 10 moved +0.251 m instead of -1.358 m, touched at 8.515471 s and registered control at 8.716667 s.
  He had seen Away 2 close from 4.940 to 3.435 m across ticks 160 to 166.
  The predicted margin stayed positive for all seven requests.
  His last forward increment at tick 167 was just 0.0019 m with the rival track now 0.05 s old.
  Away 2 touched at 9.365825 s and passed at 9.922534 s.
  Stock Home 10 had passed at 8.628163 s.
  The other changed selection case, [9886207 event 13](9886207-13-step.json.gz), converted a different gift into no subsequent strike, leaving the gift count unchanged.
- [9886501 event 36](clips/9886501-36.json) is the regression at the 2 m threshold.
  The receiver was travelling with the pass before launch and still returned 2.276 m instead of 1.431 m.
  [9886504 event 3](clips/9886504-3.json) produced three new missed swings after just one changed request even though the team played next.
- [9886504 event 32](clips/9886504-32.json) was the lone extra useful gain.
  The player initially crossed the lane and approached slowly, then hit at 20.827094 s moving at 1.040 m/s, with 0.652 m/s ball speed out.
  Travel improved from -1.828 to +1.159 m.
  His next carry came at 21.974133 s instead of 20.687171 s.
  [9886512 event 20](clips/9886512-20.json) was the different saved gift.
  Away 11 hit while moving at 2.906 m/s, Home 7 touched 0.064 s later, then Away 11 eventually passed at 19.380993 s.
  This was a recovered team play, not uninterrupted possession.
  The original opponent strike was only about 0.00054 s inside the four second cutoff.
  Count that marginal result under the fixed window and treat it cautiously.

## Frozen validation

All 114 pass strikes on 9886500 through 9886515 were retained, including 18 restarts and 21 opponent-first deliveries.
All had an addressed outfield player in the original pass intent.
No keeper received an assignment.
An opponent touched one pass within the release substep at 11.260778 s on 9886513 event 22.
That case remains a rival first with no usable motion axis or progress credit.
The other 113 copied free balls crossed the initial plane 104 times and stopped short nine times.
None of those nine changed.
The compared physical positions agreed exactly up to first contact or the end of the free-flight check on 17,413 original and 17,522 variant samples.
The free ball is never reinserted in the match.

The [114 launch comparison](validation.json) includes 95 with at least one receive request by the named player before first contact and 17 of those without the named first hit in each arm.
A missed first opportunity can still lead to a later touch.
Continuous positive swing episodes are a separate measure of actual contact attempts through the entire window.
Their counts were 147 to 148, with 77 deliberate strikes, 56 complete misses and three passive-only contacts each.
Censored episodes rose from 11 to 12.
Missed swings and passive brushes cannot be credited as deliberate plays.

First physical contacts in both arms were 86 teammates including 78 named, 21 opponents, four returns to the kicker, one interruption and two missing.
The earliest teammate other than the passer appeared at any point on 98 launches in both arms.
The earliest rival appeared on 37 versus 38.
The first subsequent deliberate pass, carry or shot went from 72 to 73 teammates, five to five original passers and 19 to 18 rivals.
One whistle and 17 missing next actions remained.
There were no simultaneous ties in those totals.
A clean next play by the original receiver without another intervening player rose from 60 to 61.
The change in that measure was 9886501 event 36, distinct from the recovered team action.

The median receiver speed on the 78 first hits rose from 0.364 to 0.379 m/s.
Median outgoing speed remained 1.129 m/s.
Receipts moving at least 1 m/s rose from 31 to 32, with a team play next on 25 versus 27.
The 0.60 to 0.20 s approach interval gave 53 to 51 against, 21 across in each, three to five slow, one short interval each and zero with the pass.
At least 1 m/s and within 30 degrees defines the directional classifications.
Approach direction is independent of instantaneous speed at impact.

| Original subgroup | Attempts | Activated | Changed requests | Named hits | Opponent first | Checks of 1 m or more | Team next | Extra useful gains |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Base end | 59 | 9 | 98 | 40 | 12 | 32 to 29 | 37 to 38 | 1 |
| Reversed | 55 | 1 | 10 | 38 | 9 | 31 to 30 | 40 to 40 | 0 |
| Home | 53 | 2 | 4 | 36 | 12 | 32 to 32 | 38 to 38 | 0 |
| Away | 61 | 8 | 104 | 42 | 9 | 31 to 27 | 39 to 40 | 1 |
| Already running with pass | 16 | 4 | 42 | 10 | 2 | 8 to 7 | 8 to 9 | 0 |
| Already running against pass | 6 | 0 | 0 | 4 | 2 | 4 to 4 | 4 to 4 | 0 |
| Release speed at least 12 m/s | 68 | 6 | 96 | 52 | 10 | 52 to 49 | 49 to 49 | 1 |
| Release speed under 8 m/s | 22 | 1 | 3 | 8 | 9 | 5 to 5 | 10 to 10 | 0 |
| Seen rival within 5 m before contact | 56 | 6 | 19 | 32 | 17 | 24 to 23 | 33 to 34 | 0 |

Subgroups overlap.
Named and rival-first counts did not change in any listed subgroup.
The receiver made 1,205 waits in the treatment paths against 1,197 in stock.
Of those 1,205, the option declined 1,022 with nonpositive longitudinal velocity, 69 for stride, five for pressure and one for horizon.
Of the remaining 108 changed targets, only 59 had even a centimetre of positive continuation, across nine launches.
It is possible to change the old backward target materially while asking for only a tiny step.
This is a major reason to separate counts of requests, launches and real running.

After locking, the timing audit compared each fresh sight against the actual changed request tick.
No changed validation target had a fresh opponent within 5 m.
The six changed exposures that met the broader pressure definition saw such a player later.
Of 44 changed development requests, nine overlapped pressure on one success, [9886002 event 31](clips/9886002-31.json).
It changed the gain from 0.494 to 1.188 m.
The approach became slow and the next carry came 0.949 s later.
All seven of the 32 selection requests that overlapped pressure were on the failed Home 10 case.
These are descriptive checks and were never supplied to the controller.

## Sighting and reaction

[Sensor controls](sights.json) used successive positions through the actual squad sensor.
The same endpoint with a marker closing at 3 m/s produced a race, while retreating allowed a 0.50 m step.
The alternative endpoint pressure test also declined with a marker 5 m off the line at x = -1 m.
The centre positions of unseen defenders at 1 m and 4 m changed neither delivered view nor choice.
A screen made the ball observation 0.05 s old and prevented a wait change.
Replacing the raw velocity by a fictitious high value did nothing.
With the ball at the same point, measured speeds of 7 and 13 m/s produced crossing estimates of 1.311 and 0.630 s.
A 2 m/s pass from 4 m away stopped short and the original movement toward it stayed available.
Mirroring the pitch reversed the target.
Tests cover both lane and step, while the saved synthetic trace uses lane.
The earlier lane test kept a real near miss at 0.62 m and found an earlier interception at 0.52 m.
Those distances are test inputs only.

[Visibility replay](visibility.json) and [pressure replay](pressure.json) copied the history and withheld one opponent only at the named final read.
They replayed the actual coaching changes.
The ball, body, gaze and other tracks had to agree before attributing a request change to that one sighting.
These are one-decision contrasts.
They do not identify the outcome of an entire alternate match.

- On 9886002, Home 4 caused a pressure refusal at tick 325 by the arrival estimate.
  At 326 a fresh sight permitted a step with a 0.0128 s margin.
  Withholding just that read left a 0.05 s old track and the player raced.
- On 9886006, removing hidden Home 3 at 342 had no effect.
  At 367 removing him also changed other tracks, so the resulting race difference is confounded.
  At 506 in the later gift, the Home 11 sight changed a carry into a chase.
  Withholding him at 515 did not change the chase.
- On 9886500 event 9 the final step came at 181, with Home 11 unseen.
  At 182 his first sight changed the decision to an ordinary race.
  With the sight withheld, the player waited and the step itself declined on stride.
  [Home 11 still won](clips/9886500-9.json) in both arms.
  On 9886200 at 166 withholding a close marker left his remembered track and the same target.
  Detecting a rival alone cannot guarantee retention.

A loss is a rival control or deliberate play before our next deliberate action.
Look from the first strictly later decision for a fresh seen rival within 0.85 m of a fresh ball, then inspect that tick and the next two.
Losses went from 24 to 22, visible cues stayed at 21 and defensive requests rose from 18 to 19.
Only one player newly switched to a defensive request in each group.
A defensive request and positive body gain toward the later ball relative to standing still over a full half second occurred 12 times in each.
One visible movement window per arm was too short.
Those counts include players already defending.
They cannot be treated as 12 new reactions.
The actual switch on 9886506 event 25 was unchanged by the option.
Away 2 switched from receive to three presses at tick 456, reduced the gap from 3.105 to 2.252 m and gained 1.108 m compared with standing still.
On 9886500 event 9, Away 2 was already pressing at tick 228 and lost 1.092 m relative to standing still even as the gap shrank.

## Separate unforced starts

Both entire rosters received the profile opt-in from kickoff on 9886800 through 9886807.
Each configuration used eight pairs of 45 s plus the same four second tail.
There was no assigned launch or named receiver in these games.
The counts below are totals over equal time and starts.
The teams and their passes can diverge after a changed decision.

| Measure | Original setup | Reversed ends | Complete lineups exchanged |
| --- | ---: | ---: | ---: |
| Passes | 80 to 89 | 82 to 82 | 88 to 94 |
| Receive requests on distinct deliveries | 64 to 66 | 59 to 62 | 67 to 69 |
| Requested but missed first | 9 to 8 | 12 to 13 | 15 to 14 |
| Named first | 55 to 58 | 48 to 50 | 52 to 55 |
| Opponent first | 15 to 13 | 17 to 19 | 22 to 27 |
| Team next | 54 to 66 | 52 to 50 | 50 to 52 |
| Gifts | 7 to 4 | 6 to 8 | 6 to 7 |
| Unresolved next | 6 to 7 | 12 to 10 | 14 to 13 |
| Back at least 1 m | 41 to 38 | 37 to 38 | 42 to 45 |
| Useful forward gains | 3 to 3 | 2 to 2 | 1 to 1 |
| Approaching with the pass | 3 to 3 | 2 to 2 | 1 to 1 |
| Unique changed requests in 45 s | 64 | 60 | 49 |
| Starts with any change out of eight | 5 | 3 | 5 |

The [ordinary totals](ordinary.json) distinguish player-ticks across all players from the work of a particular named runner before the first contact.
Those 64, 60 and 49 changes are all player-ticks, including requests outside the matched receiver window.
All 11 idle pairs had identical complete event and observation hashes through 49 s.
The same eight starts across conditions are dependent and the three setups cannot establish a population effect.

## Starting room sensitivity and prior work

The [prior room comparison](../receipts/space-notes.md) looked at completed deliveries with distance and speed restrictions.
It reported 73 of 95 original returns of at least 1 m versus 19 of 295 across two tracking games after requiring 4 m of room and excluding an existing return of 1 m/s.
It motivated separating initial motion and testing two thresholds.
The current study kept all attempts and used the launch velocity axis.
This is a sensitivity check, with different denominators and no comparison to a human target rate.
The true nearest defender at the launch decision and prior 0.4 s signed velocity are read-only fields.
One validation launch had no valid direction.

| At least 4 m room and preceding signed velocity above -1 m/s | Exposures | Named hits | Back 1 m | Back 2 m | Useful gains |
| --- | ---: | ---: | ---: | ---: | ---: |
| Validation | 87 to 87 | 66 to 66 | 53 to 49 | 36 to 37 | 0 to 1 |
| Ordinary | 61 to 68 | 48 to 50 | 34 to 31 | 20 to 20 | 3 to 3 |
| Reversed | 65 to 59 | 44 to 43 | 33 to 34 | 19 to 19 | 2 to 2 |
| Exchanged | 67 to 71 | 45 to 47 | 35 to 37 | 24 to 22 | 1 to 1 |

The [prior wait investigation](../receipts/room-notes.md), [formula records](../receipts/room-proof.json), [direction plan](../receipts/run-direction-plan.md) and [arrival notes](../receipts/arrival-notes.md) supplied the original claims to check.
The [earlier controlled reception study]($EXPERIMENT_CHECKOUT/research/contact/receiving.md) already found that slowing an approach could lose real races.
The existing intercept, arrival, forecast, match and motor were reused.
Another passing forecast or a motor rewrite was unnecessary for this test.

The [project reading notes](../SOURCES.md) supplied the following design references.
[FIFA's directional exercise](https://www.fifatrainingcentre.com/en/practice/elite-sessions/in-possession/directing-the-ball-with-the-first-touch.php) motivated keeping the next play and testing opposing approaches.
[Spearman's pitch control work](https://static.hudl.com/craft/downloads/SSAC2018_Beyond_Expected_Goals.pdf?mtime=20180327111214) motivated separating arrival, control and actual play.
[The B-Human motion generator](https://docs.b-human.de/coderelease2026/motion/motion-walkgenerators/) motivated a shared time allowance for the requested lateral and forward step.
These are design influences from the supplied notes.
No external data, code or thresholds were imported.
