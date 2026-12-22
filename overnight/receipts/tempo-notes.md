# A fast ball almost never goes around a corner on the next pass

A receiver usually watches the ball come all the way in before considering a pass.
That costs real time.
It also leaves a narrow choice of angles if the player has already turned to face the incoming ball.

## One observable failure

On seed 2203 Away 11 passes at 59.2062 s.
Away 3 has a fresh sight and believes the ball is approaching at 6.729 m/s on decision tick 1211.
He asks to receive with zero swing, touches at 60.5925 s, holds on the next decision, and requests a pass on tick 1213.
He releases at 60.8117 s and reaches a teammate 6.74 m away.
The new path turns 177.68 degrees, almost straight back down the incoming line.

In the first three minutes of the six archived games there were 90 eligible deliveries of 8 to under 16 m.
All 90 receivers saw the ball on the decision that governed contact.
In 89 the private speed and direction selected receive, with a requested swing of zero.
One chased.
None of the 90 asked for a swing at that decision.
An early swing request in the last 0.30 seconds existed in only one example.
This describes these 90 openings, not all passes or a failure to perceive in general.

## A counterexample worth keeping

Swapping plans in 2202 gives the one qualifying fast redirect at 1963.25168 s.
Away 3 has passed to Away 10.
The receiver sees 6.04 m/s, waits on tick 39265, feels contact and sees 0.834 m/s on tick 39266.
He then requests a 10.14 m/s swing.
The next strike comes 0.18646 seconds after receipt and changes course by 130.13 degrees.
Away 11 reaches it.
This was two contacts, not a single first-time strike.
The observer reproduced all 3811 archived events up to the cutoff.
See tempo-counter.json and tempo-recount.json.

On the original plans, four apparent instant changes of direction in the primary distance band had mean incoming speeds below 4 m/s.
One took 5.08 seconds to reach the receiver, whose estimated ball speed was then zero.
Counting only the interval after arrival can conceal a long wait.

## Football reference

The source is [StatsBomb open data](https://github.com/statsbomb/open-data/tree/4b73468fc5b0f1950f9f66fada70ad3a4f9327cb), from the 2015/16 Premier League.
The [event specification](https://github.com/statsbomb/open-data/blob/4b73468fc5b0f1950f9f66fada70ad3a4f9327cb/doc/StatsBomb%20Open%20Data%20Specification%20v1.1.pdf) distinguishes an intended receipt and a completed pass.
The original audit convenience sample comprises 60 games.
All 60 local files and the competition manifest match the pinned public tree without newline changes.
There are 58,082 passes in the original counts and 16,776 completed regular-play passes without a special type and with a recipient.
Restricting to ground passes and requiring one linked compatible successful receipt left 13,960.
One lacked the expected link and eight reception times preceded release.
The maximum absolute disagreement with duration was 2.43 s rounded up.
Fifty had discrepancies over 0.01 s.
I retained the reported timestamp in the primary counts and excluded those 50 from the speed comparison before the distance and speed conditions.

For the simulation I used every actual pass strike in game time after the first contact following a restart.
The very next contact must come from a single other teammate.
Only that receiver can strike again before the pass or shot being measured.
A control label is not a strike.
For the event sample the next pass or shot must come from that recipient in the same possession and period.
Use a maximum of five seconds from receipt.
Pressure, definition of a successful pass, intervening touches and equality of start locations differ across providers.
The game cannot replicate the event annotation rules exactly.
These are descriptive counts, not enough to set a correct rate or prove a causal effect size.
This analysis does not count a planned kick as a successful first-time action.
The comparison is actor and ball events, not measured 3D ground contact.

| Incoming 8 to under 16 m | Eligible receipts | Receiver passes within 5 s | Within 0.25 s | Median receipt to pass | Median pass start to next pass start |
| --- | ---: | ---: | ---: | ---: | ---: |
| 60 reference matches | 6754 | 5896 | 1508 | 1.068 s | 2.269 s |
| Six original games | 2478 | 1347 | 46 | 1.777 s | 3.134 s |
| Plans exchanged | 2438 | 1334 | 69 | 1.773 s | 3.120 s |
| Ends reversed | 2498 | 1378 | 48 | 1.774 s | 3.093 s |
| Shared turf prototype | 2432 | 1245 | 36 | 1.797 s | 3.162 s |

Among the receiver passes the range of rapid releases per game is 14.71% to 38.75% in this reference and 0.91% to 5.26% in the original six.
Using the logged duration for the reference instead gives 1,512 rapid releases.
The difference also occurs inside each of the 8-12 and 12-16 m bands, and is apparent in the 4-8 and 16-24 m bands.
Only 16 original receptions were in the 24-32 m band, too few for a strong extension.
The two original plans alone gave 24 of 828 and 22 of 519.
Six starts reused under altered conditions do not make 24 independent fixtures.

## Harder control after seeing the slow examples

Match incoming distance and average travel speed (6 to under 14 m/s), exclude the duration mismatches and count only a regular ground pass for the outgoing reference.
A rapid pass is one released within 0.25 s.
A redirect here requires that outgoing ball to reach another teammate at least 4 m away, with a course change of at least 45 and under 135 degrees.
This is a geometric diagnostic.
It does not judge the quality of a backpass or imply that a pass was available.

| Sample | Eligible receipts | Rapid | Reached teammate at least 4 m away | Redirects | Redirects with positive measured delay |
| --- | ---: | ---: | ---: | ---: | ---: |
| 60 reference games | 5375 | 863 | 760 | 419 | 188 |
| Original six | 2347 | 21 | 12 | 0 | 0 |
| Plans exchanged | 2325 | 45 | 23 | 1 | 1 |
| Ends reversed | 2388 | 31 | 24 | 0 | 0 |
| Shared turf | 2315 | 18 | 10 | 0 | 0 |

A second counter independently enumerated adjacent pass pairs using integer event times and complex angles and reproduced every rapid, completed, redirect and positive-delay count.
59 of 60 reference games had a redirect, 57 after removing zero-duration examples.
Every one of the 12 original qualifying fast completions went back by at least 135 degrees.
Restricting mean incoming speed to 6-8, 8-10 or 10-12 m/s separately gave zero original redirects versus 101, 123 and 124 in the unfiltered-duration reference bins.
Dropping exact zeros still left 386 rapid regular ground passes in the reference and 21 in the original six.
The first row uses observed timings that may be coarsened by data collection.
None of the numbers is a human reaction-time threshold.

## The next causal question

On the reviewed source, src/small-match/player.ts lines 381-406 explicitly return hold, receive or chase before the kick chooser.
A perceived speed above 1.5 m/s and approach component over half the speed normally selects receive.
It requests no swing.
The greater-than-3 m/s chase branch also precedes choosing a kick.
The 0.05 s preparation time and acceleration limit are in src/small-match/model.ts lines 24-25.
The support, alignment and actual swing motor are in src/small-match/movement.ts lines 118-126.
Previously stored energy can still produce a contact during wind-down.
No literal prohibition of every instant pass follows.

The decision ordering can exclude a prepared outlet.
It does not by itself prove the foot could have reached a different part of the incoming ball, the available time would have permitted it or another teammate was a safe option.
Replay identical histories to separate a viable late choice from a mechanical limitation, then let opponents react in the same simulation.
Keep clean missed opportunities and recoveries.
Do not reduce preparation time to chase a statistic.

## Reproduction and files

Use Node 24 and Python 3 with the same checkout and the original archived games.
Run these scripts on copies in an empty output folder with the input paths described in tempo-plan.md.
Their exclusive writers prevent accidental overwriting of a completed run.

- tempo-input.py validates the public inputs.
- tempo-tests.py exercises cancellations, opponents, time cutoffs, ambiguous impulses, immediate and delayed passes, wrong period, failed receipt, height and possession.
- tempo.py takes one of sb, base, flip, swap or ground.
- tempo-sensitivity.py sb base swap flip ground and tempo-recount.py reproduce the stricter counts.
- tempo-focus.py chooses the example rows by recorded time.
- tempo-probe.py takes each of 2201, 2202, 2203, 2204, 2205 and 83167, calling tempo-probe.mjs against the original match.
- tempo-private.py inspects 90 opening and five additional cases on the six matched prefixes.
- tempo-single.py rechecks the plan-swapped example.
- tempo-trace files retain only simulated observations.
No real-player event rows were exported.
