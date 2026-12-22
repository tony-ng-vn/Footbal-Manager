# Why the runner can look backward

The target can keep moving while the gap stays short.
At 2.5 m the [current heading calculation](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/eleven/decisions.ts#L287-L320) uses 30 percent of its available turn from the ball towards the run before its rate limit.
The calculation sees the current velocity, target, stance and ball estimate.
A destination that advances every tick can keep the same 30 percent weight indefinitely.
With the ball well behind the runner this can yield a genuinely backward request.
The [motor](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/small-match/movement.ts#L31-L47) then aims for at most 3 m/s when the target is behind the achieved body.
Opening far enough to get a positive forward component can change acceleration, the next plant, where the boot goes and the view from the new position.

The controlled and live tests found real gains and real costs.
The safest current decision is to retain the existing heading calculation.
An uninterrupted history of advancing requests does not establish that the player can afford to keep accelerating.
The [withdrawal test](withdraw.json) shows why this matters even when the ball remains visible.

## What was recovered from the existing opening

I checked the [earlier pose measurements](../reuse/pose/MEASUREMENTS.md), [destination audit](../reuse/pose/target-stock.json), [Player Lab episode](../candidate/episodes.json) and [locomotion signatures](../locomotion/results.json) against the local source.
The [input checks](inputs.log) and [baseline](baseline.json) cover the original 2201 game stream, frames, events, private replay and first 15 seconds.
With the new observation wrappers inactive, the original match and the instrumented match also agreed on all 8,822 full private beliefs and all 32 events.
See the [inactive control](inert.json).
No historical pose, observation, motion asset or previous receipt was rewritten.

The [engine](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/small-match/engine.ts#L128-L160) shows a frame before executing six motor steps.
I compared a request at tick t-1 to the observed body at t.
Travel for scoring uses an eight-tick centred position chord.
The existing 25-centre selection found 23 disjoint quiet windows and the same five rearward windows.
In those five, the unmodified helper reproduced all 125 preceding requests and the achieved heading matched every request.
The target was behind the requested heading 115 times, and 122 ball readings were fresh.
Median net travel was 3.595 m while the target advanced a median 3.586 m over 1.2 s.
These are the five intervals to account for, including any that lose comparability.

| Runner and pose ticks | Action | Body from travel, deg | Private ball from travel, deg | Target gap, m | Nearest known rival, m | Narrow shadow changes out of 25 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| home-7, 268 to 292 | Support | 93.01 | 157.75 | 3.70 | 18.52 | 20 |
| home-11, 275 to 299 | Support | 126.48 | 167.74 | 2.64 | 1.88 | 0 |
| away-2, 232 to 256 | Cover | 140.34 | 173.92 | 2.47 | 0.84 | 0 |
| away-2, 277 to 301 | Cover | 161.86 | 168.19 | 1.27 | 1.16 | 0 |
| away-3, 272 to 296 | Cover | 146.83 | 153.77 | 1.28 | 1.37 | 0 |

Angles, gaps and rival ranges are within-window medians.
These are angle magnitudes measured against travel.
A known rival can be a remembered sighting.
The three defenders were explicitly asked to [track a runner goal-side](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/eleven/decisions.ts#L522-L545) for all three windows.
Both wingers were keeping the outside lane available.
Four of these five same-gap examples involved close rivals.
No human intent label establishes that any one of the five should have turned.

## What the player was allowed to change

The [private observer](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/small-match/player.ts#L451-L501) provides a filtered belief and the actual movement request.
Each runner keeps only its own previous position and target, action, direction, timing and at most 20 shared step distances.
For each step project the movement of the runner and of the destination onto the current requested direction.
Accumulate the lesser positive distance so a jump of the point cannot count as a jump of the runner.
After ten consecutive advancing intervals, add this progress only to the gap used to blend watch and run.
A fixed point, backward step, interrupted sequence or reversal clears the evidence.
The real motor target and velocity term in the original heading helper stay intact.

Only ordinary outfield support or cover, with a fresh ball estimate, no restart, no recent touch or recovery, no swing, and the current runFacing request are eligible.
The correction has no effect at 1 m or less or at 6 m or more.
The guarded version clears history for a known opponent or ball within 3.64 m.
That engineering distance is two body radii plus two runners at 6 m/s over the existing 0.25 s approach time.
It is a conservative proximity check, not a prediction of a fast ball.
The narrow version also requires a target and velocity behind the stock facing when opening begins.
It can finish opening while the evidence continues.
The policy has no player identity exception, seed, future path, true ball, pass outcome, teammate memory or external trajectory.
Window selection, true ball and opponent layouts are confined to setup, the original sensor and scoring.

The [first shadow](progress.json) changed 373 of 8,822 requests.
It interfered with 42 requests in the three pressured tracking windows and six of the deliberately opposed end-state probes.
I rejected it before application.
The [guarded shadow](guarded.json) changed 181 requests, including two that pointed farther from current travel.
The [narrow shadow](onset.json) changed 57, all towards current travel.
Neither protected version changed a request under the pressure screen, on a stale sighting or in the four other rearward windows.
The 144 paired endpoint probes include both leading shoulders, goals at 0.75, 2.5 and 8 m, four or twenty previous steps, stationary and moving goals, and initial ball angles of 0, 100, 160 and 180 degrees.
The equal-ending-state test [failed with the stock stub](red.log) before the history mechanism existed.
A separate test changes the hidden ball while preserving the private image.

## Movement and the cost of a changed instruction

The [controlled course protocol](courses.md) uses the real motor and sensor with a stationary ball far outside boot range.
Travel is straight along positive x.
The moving gap advances relative to each runner until the same fixed finish at x=8.5 m.
The independent point instead advances at 3 m/s until it reaches the finish, so a faster runner cannot move it.
Only the two rear angles and their mirrors passed the joint angle and progress screen with the narrow rule.

| Controlled movement | Body offset from travel in degrees, stock to trial | Entry within 0.55 m in seconds, stock to trial |
| --- | ---: | ---: |
| Moving 2.5 m gap, ball initially at 100 degrees | 76.13 to 76.13 | 2.233 to 2.233 |
| Moving 2.5 m gap, ball initially at 160 degrees | 122.65 to 64.29 | 2.658 to 1.992 |
| Moving 2.5 m gap, ball initially at 180 degrees | 140.47 to 83.27 | 2.658 to 2.200 |
| Independently advancing point, 100 degrees | 86.75 to 82.23 | 2.458 to 2.142 |
| Independently advancing point, 160 degrees | 122.65 to 66.69 | 2.658 to 2.175 |
| Independently advancing point, 180 degrees | 140.47 to 83.31 | 2.658 to 2.367 |

The table shows one shoulder sign.
The [full narrow results](onset-courses.json) keep both signs, misses, pressure, support timing, brief advance and the stationary short and long courses.
Across 44 paired comparisons, 34 paths were identical, eight met both benefit criteria and two changed below the joint criterion.
The [broader guard](courses.json) met both criteria in twelve, with additional changes when the ball was across the run.
All four pressured paths were identical in both experiments.
The marker was observed at all 100 decisions and blocked the ball for 57 of those decisions in the 160-degree case in both arms.
There were no new lost sightings or late arrivals in these courses.
At 160 degrees the trial reversed rotation direction twice versus zero in stock, even with the same maximum yaw.
Mirrors and repeated endpoints are dependent.

The [freeze](freeze.json) preceded the separate [late change of request](challenge.md).
For each policy the two possible continuations had identical private observations, requests, positions and boot histories up to 1.5 s.
At the cue the point either stopped at x=7 m or returned to its original x=2.5 m.
The same initial 160-degree course put stock at x=4.500 m at 3 m/s and the trial at x=5.426 m at 4.365 m/s.

| Ball angle | Stop ahead, stock to trial | Withdraw, stock to trial | Fastest possible trial return given cue state | Minimum deficit to actual stock |
| --- | ---: | ---: | ---: | ---: |
| 160 degrees | 0.658 to 0.292 s | 1.067 to 1.575 s | 1.392 s | 0.325 s |
| 180 degrees | 0.658 to 0.458 s | 1.067 to 1.392 s | 1.242 s | 0.175 s |

Times start at the cue.
Both shoulders gave the same delays.
At 160 degrees the trial travelled another 1.222 m before turning back versus 0.488 m in stock.
Entry was 61 physical steps late and sustained settling was 62 steps late.
The [optimistic bound](bound.md) gives the trial full braking even during flight and ignores the cost of turning.
At step 166 its best possible x was still 3.051 m, just outside x=3.05 m.
Stock had arrived by step 128.
Even an ideal return would therefore lose at least 39 steps.
The [bound result](bound.json) and [independent sum](audit.log) agree.
This is a collision-free statement about these cue states.
It does not rule out a better earlier choice.

## Live play

The [single intervention](onset-single.json) was enabled for the unmarked winger from the first preceding decision.
His first actual change was at tick 272 with identical private views and an unchanged prefix.
The raw motor boot changed at substep 1 of that tick and the body position at tick 273 substep 1.
By tick 274 a nearby defender had changed its destination.
The intent remained support for all 25 observations.
Median body offset decreased from 93.006 to 74.198 degrees.
Projected displacement between decision 267 and pose 292 grew from 3.860 to 4.843 m.
The stock end projection was crossed 0.275 s sooner.
From the last preceding decision, entry within 0.55 m of its original requested point took 0.292 s versus 0.617 s.
This is a crossing of a common reference point.
It does not establish sustained control of the new live target.

The mean chord speed changed from 3.067 to 3.850 m/s and the window failed the original quiet criteria.
There were 24 changed support samples over the 150 physical steps.
All 401 ball positions and 32 events matched.
No fresh view was lost inside that window.
Over the whole opening four later views were lost and 21 gained.
At tick 343 the winger was displaced by 1.735 m and the same away-7 was 0.081 m from his sight line.
In stock the opponent was 0.243 m away from it, just 2.9 mm outside the [blocking distance](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/small-match/perception/sight.ts#L53-L68).
The other three losses were by home-10.
In all four [single-image interventions](ray.json), restoring only observer position restored the sighting.
Restoring only gaze or blocker position recovered none.
Occlusion is sensitive to small position changes, so these counts do not establish net tactical harm.

| Applied opening | Changed requests | Stock windows still comparable | Identical event prefix out of stock events | Lost and gained fresh live ball sightings |
| --- | ---: | ---: | ---: | ---: |
| [Isolated winger, either protected version](single.json) | 11 | 22/23 | 32/32 | 4 lost, 21 gained |
| [Guarded 2201](all.json) | 282 | 17/23 | 13/32 | 519 lost, 582 gained |
| [Narrow 2201](onset-live.json) | 47 | 16/23 | 13/32 | 705 lost, 510 gained |
| [Narrow 2201 with one lateral change](shift.json) | 42 | 21/30 | 15/42 | 544 lost, 507 gained |
| [Narrow ordinary 83167](ordinary.json) | 14 | 25/25 | 44/44 | 0 lost, 0 gained |

Comparable means the original interval remains quiet, within the same 0.5 m/s bin and 0.20 m/s caliper and the same signed travel sector.
The original opening changes course before all five rearward intervals in both whole-team interventions.
Neither retains a comparable one among those five.
Neither directly changed those actors at their old times in the diverged game.
For example, the guarded run counted zero later rearward quiet windows.
That count alone would give a misleading impression of success.
The larger sight counts compare the same players and timestamps on different sequences of play.
They cannot be treated as paired fixes or failures of perception on identical scenes.

Only away-8 needed to change movement before the first altered pass under the [narrow rule](pass.json).
At tick 89 his body followed a different support request.
At tick 142 the first difference seen by the passer was a 1.35 cm change in the freshly seen away-8 position, with self and ball unchanged.
At tick 144 the aim changed by 7.62 cm.
At tick 161 away-6 still aimed to lead away-8 but the strike changed from 11.20349 to 11.21613 m/s.
The pressured away-6 reception at tick 121 had already happened in both arms.
The first 16 event actors and kinds still matched before a home-10 touch at 10.700 s was replaced in order by a home-6 touch at 12.215 s.
Five stock touches no longer matched within one decision and twelve new ones appeared.
These totals include changed timings and later decisions, so they cannot measure a reception success rate.

Moving only the home-7 starting position 0.5 m towards the centre gave a different comparison.
A surviving home-5 cover window had 21 direct request changes.
Its angle changed from 164.92 to 156.83 degrees and its boot path shifted by up to 30 cm.
The body remained in the half-pace regime, gained less than 1 mm along the path and crossed the reference gate at the same time.
Both arms missed the old final target.

The 83167 control matched the [locomotion private observation](../locomotion/pace/baseline.json), the [original touch](../locomotion/passage.json) and the complete 15 s stock digest.
The away-6 receipt at 6.051450896 s and home-2 reversal of 171.455 degrees were unchanged.
The first changed request was tick 217 and the first different body position tick 229 substep 1, after those events.
This opening contained no rearward quiet interval in either arm.

## Limits and next question

No step exceeded the 6 m/s speed limit, 6 rad/s physical turn limit or 9 m/s^2 free acceleration limit.
Free flight did not add propulsion.
The measurement separates possible body and post impulses from free acceleration.
Every changed request respected the existing speed-dependent heading limit.
Because heading moves the effective boot, early foot displacements are measured before ankle response and contacts are checked against the actual events.
This remains the original single effective boot model.

No independent human sample or new reference pairs were used.
The earlier pose work credits [SkillCorner](https://github.com/SkillCorner/opendata/blob/4340d274572876239c154c90bc507a9b3250a656/data/bodypose/README.md).
Only its saved aggregate context and game-side receipts are used here.
These results concern simulated motion and cannot establish spectator preference or human intent.

Before another pace change, check whether the player's current reason for a run justifies the extra braking distance.
The [offer code](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/eleven/offers.ts#L39-L49) already has a short review time for a particular passing lane.
[Support and marking](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/eleven/decisions.ts#L490-L545) can invalidate it or select a new point.
A review time gives no guarantee of continuing in the same direction.
First record that distinction without changing the match.
Then challenge any private rule on both continuations and the actual sight loss before considering integration.
