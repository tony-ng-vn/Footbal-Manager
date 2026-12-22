# What changed under pressure

The initial comparison uses a private launch by A against a private B, versus a fixed request by A at 0.20 s against the same private B.
Both start with one ball and the same positions and private observation prefix.
The imposed clock only requests a launch.
It cannot override the shared admission check.
The main criterion is a completed, supported A strike which stays out of a reachable B's way on both mirrors.
See [the selection](selection.md), [the complete paired table](paired.csv) and [each differing side](differences.csv).

## Independent starting positions

The denominator is a physical draw.
A draw succeeds only when its two mirrors both pass.
Gain and loss require a difference on the same draw.
Net is in percentage points of the denominator shown.

| Measure | Block | Draws | Private | Clock | Gains | Losses | Net pp |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Primary | validation | 32 | 11 | 8 | 3 | 0 | 9.375 |
| Primary | broad | 32 | 2 | 1 | 1 | 0 | 3.125 |
| Longer support | validation | 32 | 6 | 4 | 3 | 1 | 6.25 |
| Longer support | broad | 32 | 1 | 1 | 0 | 0 | 0.0 |
| Both paths complete | validation | 27 | 10 | 8 | 2 | 0 | 7.407 |
| Both paths complete | broad | 28 | 2 | 1 | 1 | 0 | 3.571 |
| Opportunity in both | validation | 18 | 10 | 8 | 2 | 0 | 11.111 |
| Opportunity in both | broad | 9 | 2 | 1 | 1 | 0 | 11.111 |
| Both reach in isolation | validation | 14 | 8 | 8 | 0 | 0 | 0.0 |
| Both reach in isolation | broad | 2 | 1 | 1 | 0 | 0 | 0.0 |
| Both A commands launch | validation | 27 | 8 | 8 | 0 | 0 | 0.0 |
| Both A commands launch | broad | 16 | 1 | 1 | 0 | 0 | 0.0 |
| Both launch and opportunity | validation | 16 | 8 | 8 | 0 | 0 | 0.0 |
| Both launch and opportunity | broad | 2 | 1 | 1 | 0 | 0 | 0.0 |
| A touches first | validation | 32 | 22 | 17 | 7 | 2 | 15.625 |
| A touches first | broad | 32 | 18 | 11 | 8 | 1 | 21.875 |
| Supported A first | validation | 32 | 19 | 15 | 5 | 1 | 12.5 |
| Supported A first | broad | 32 | 9 | 5 | 5 | 1 | 12.5 |
| Supported A alone | validation | 32 | 27 | 21 | 7 | 1 | 18.75 |
| Supported A alone | broad | 32 | 11 | 6 | 5 | 0 | 15.625 |
| Supported A escape vs stride | validation | 32 | 19 | 15 | 5 | 1 | 12.5 |
| Supported A escape vs stride | broad | 32 | 9 | 5 | 5 | 1 | 12.5 |

Primary includes failed or stopped paths with zero credit.
The common complete subset requires both main arms clean on both mirrors.
The next subset also requires that B independently reach the unaltered ball and make the same motor start, including continuing on stride.
The stricter isolation check additionally requires each corresponding isolated A to reach cleanly with the same start.
The two common-launch rows are post-result explanations of the difference.
The unopposed and stride rows have no B opportunity requirement.
The B-only control removes A, so its view can differ.
We require the same motor choice and launch tick for the opportunity label.
No change of B launch between the active and its B-only control occurred in the two pressure blocks.

All four paired gains were motor refusals at tick 4 versus admissions at tick 5.
The three validation draws were 9868500, 9868508 and 9868524.
The wider gain was 9868818.
A's isolated fixed path misses on all eight differing sides by 48.323 to 88.767 mm.
The fixed path of 9868508 also becomes physically unreliable in the duel, so it drops out of the common-clean comparison.
There is one longer-support loss on 9868515 and the wider gain does not sustain longer support.
No paired advantage remains when both A commands launch.
The pressure gate, including a positive common-opportunity net and nonnegative longer-support net, admits a replication only.
The wider margin is a single draw.
The contrast does not isolate a perceptual advantage over an equally admissible clock.

## Conditions and outcomes

Here each row counts individual sides.
Each pressure condition has 64 observations and each response condition has 32.
A first, B first, A escape, B escape and two actors count completed credible paths only.
Escape counts separation even without a genuine opponent opportunity or an intentional strike.
A path with no contact or with an unresolved ending contributes to no conclusion.
A clean launch with no touch by that player is a miss.
LateA and late substitute six ticks of transport delay.
FirstA and firstB instead omit the first four captures.
A near miss by B means no B touch and a positive minimum sphere gap of at most 50 mm on a complete path.
The opportunity and paired credit fields only apply to active and fixed in pressure blocks.

### Validation

| Arm | Clean | Invalid | Stop | No conclusion | A first | B first | A escape | B escape | Two actors | B near miss |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| solo | 60 | 4 | 0 | 4 | 60 | 0 | 0 | 0 | 0 | 0 |
| aloneB | 64 | 0 | 0 | 26 | 0 | 38 | 0 | 0 | 0 | 2 |
| stride | 52 | 12 | 0 | 12 | 52 | 0 | 44 | 0 | 8 | 2 |
| active | 60 | 4 | 0 | 4 | 44 | 16 | 42 | 16 | 2 | 0 |
| fixed | 58 | 6 | 0 | 10 | 34 | 20 | 32 | 16 | 6 | 0 |
| fixedSolo | 60 | 4 | 0 | 16 | 48 | 0 | 0 | 0 | 0 | 0 |
| fixedStride | 56 | 8 | 0 | 20 | 44 | 0 | 34 | 0 | 10 | 2 |
| passiveA | 62 | 2 | 0 | 28 | 0 | 36 | 0 | 24 | 12 | 2 |
| opposite | 48 | 16 | 0 | 16 | 48 | 0 | 46 | 0 | 2 | 0 |
| late | 52 | 12 | 0 | 12 | 52 | 0 | 44 | 0 | 8 | 2 |
| lateA | 64 | 0 | 0 | 22 | 10 | 32 | 10 | 24 | 8 | 2 |
| firstA | 62 | 0 | 2 | 14 | 28 | 22 | 28 | 20 | 2 | 0 |
| firstB | 52 | 12 | 0 | 12 | 52 | 0 | 44 | 0 | 8 | 2 |
| away | 60 | 4 | 0 | 4 | 60 | 0 | 60 | 0 | 0 | 0 |
| outward | 58 | 6 | 0 | 6 | 44 | 14 | 42 | 14 | 2 | 0 |
| inward | 56 | 4 | 4 | 8 | 40 | 16 | 38 | 16 | 2 | 0 |

| Arm | A sight ms | A launches | A misses | A transfer | A long | B sight ms | B launches | B misses | B transfer | B long |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| solo | 50 | 64 | 0 | 54 | 29 | - | - | - | - | - |
| aloneB | - | - | - | - | - | 50 | 40 | 2 | 22 | 16 |
| stride | 50 | 64 | 0 | 38 | 21 | 50 | 0 | 0 | 0 | 0 |
| active | 50 | 64 | 16 | 38 | 21 | 50 | 40 | 24 | 16 | 16 |
| fixed | 50 | 54 | 16 | 30 | 14 | 50 | 40 | 18 | 16 | 16 |
| fixedSolo | 50 | 54 | 2 | 42 | 22 | - | - | - | - | - |
| fixedStride | 50 | 54 | 2 | 30 | 14 | 50 | 0 | 0 | 0 | 0 |
| passiveA | 50 | 0 | 0 | 0 | 0 | 50 | 40 | 2 | 22 | 16 |
| opposite | 50 | 64 | 0 | 40 | 23 | 50 | 13 | 11 | 0 | 0 |
| late | 50 | 64 | 0 | 38 | 21 | 300 | 10 | 10 | 0 | 0 |
| lateA | 300 | 10 | 0 | 6 | 0 | 50 | 40 | 8 | 22 | 16 |
| firstA | 250 | 34 | 4 | 14 | 4 | 50 | 40 | 16 | 20 | 16 |
| firstB | 50 | 64 | 0 | 38 | 21 | 250 | 14 | 14 | 0 | 0 |
| away | 50 | 64 | 0 | 54 | 29 | none | 0 | 0 | 0 | 0 |
| outward | 50 | 64 | 14 | 38 | 21 | 50 | 30 | 16 | 4 | 4 |
| inward | 50 | 64 | 16 | 34 | 19 | 50 | 40 | 20 | 16 | 16 |

### Broad

| Arm | Clean | Invalid | Stop | No conclusion | A first | B first | A escape | B escape | Two actors | B near miss |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| solo | 64 | 0 | 0 | 24 | 40 | 0 | 0 | 0 | 0 | 0 |
| aloneB | 62 | 2 | 0 | 44 | 0 | 20 | 0 | 0 | 0 | 8 |
| stride | 61 | 3 | 0 | 19 | 39 | 6 | 36 | 4 | 5 | 8 |
| active | 61 | 3 | 0 | 17 | 37 | 10 | 34 | 9 | 4 | 8 |
| fixed | 58 | 6 | 0 | 28 | 22 | 14 | 20 | 11 | 5 | 8 |
| fixedSolo | 60 | 4 | 0 | 40 | 24 | 0 | 0 | 0 | 0 | 0 |
| fixedStride | 58 | 6 | 0 | 34 | 24 | 6 | 22 | 4 | 4 | 6 |
| passiveA | 56 | 8 | 0 | 40 | 4 | 20 | 4 | 15 | 5 | 8 |
| opposite | 51 | 10 | 3 | 23 | 33 | 8 | 33 | 6 | 2 | 2 |
| late | 59 | 5 | 0 | 19 | 39 | 6 | 36 | 4 | 5 | 8 |
| lateA | 56 | 8 | 0 | 40 | 4 | 20 | 4 | 15 | 5 | 8 |
| firstA | 54 | 10 | 0 | 34 | 10 | 20 | 10 | 15 | 5 | 8 |
| firstB | 61 | 3 | 0 | 17 | 39 | 8 | 36 | 4 | 7 | 8 |
| away | 63 | 0 | 1 | 24 | 40 | 0 | 40 | 0 | 0 | 0 |
| outward | 58 | 6 | 0 | 22 | 36 | 6 | 34 | 6 | 2 | 2 |
| inward | 56 | 4 | 4 | 22 | 33 | 9 | 30 | 9 | 3 | 8 |

| Arm | A sight ms | A launches | A misses | A transfer | A long | B sight ms | B launches | B misses | B transfer | B long |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| solo | 100 | 40 | 0 | 22 | 14 | - | - | - | - | - |
| aloneB | - | - | - | - | - | 100 | 22 | 2 | 12 | 4 |
| stride | 100 | 40 | 0 | 18 | 12 | 100 | 0 | 0 | 0 | 0 |
| active | 100 | 40 | 0 | 18 | 12 | 100 | 22 | 12 | 5 | 3 |
| fixed | 100 | 40 | 14 | 10 | 6 | 100 | 22 | 8 | 7 | 3 |
| fixedSolo | 100 | 40 | 14 | 12 | 8 | - | - | - | - | - |
| fixedStride | 100 | 40 | 12 | 10 | 6 | 100 | 0 | 0 | 0 | 0 |
| passiveA | 100 | 0 | 0 | 0 | 0 | 100 | 22 | 2 | 9 | 3 |
| opposite | 100 | 40 | 0 | 17 | 11 | 100 | 10 | 4 | 2 | 0 |
| late | 100 | 40 | 0 | 18 | 12 | 300 | 6 | 4 | 0 | 0 |
| lateA | 300 | 0 | 0 | 0 | 0 | 100 | 22 | 2 | 9 | 3 |
| firstA | 300 | 10 | 2 | 0 | 0 | 100 | 22 | 2 | 9 | 3 |
| firstB | 100 | 40 | 0 | 18 | 12 | 300 | 4 | 2 | 0 | 0 |
| away | 100 | 40 | 0 | 22 | 14 | none | 0 | 0 | 0 | 0 |
| outward | 100 | 40 | 0 | 18 | 12 | 100 | 12 | 4 | 4 | 2 |
| inward | 100 | 40 | 0 | 14 | 12 | 100 | 22 | 10 | 5 | 3 |

### Return

| Arm | Clean | Invalid | Stop | No conclusion | A first | B first | A escape | B escape | Two actors | B near miss |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active | 24 | 8 | 0 | 8 | 24 | 0 | 14 | 0 | 10 | 0 |
| aloneB | 32 | 0 | 0 | 32 | 0 | 0 | 0 | 0 | 0 | 0 |
| stride | 23 | 9 | 0 | 9 | 23 | 0 | 18 | 0 | 5 | 0 |
| fixedB | 23 | 9 | 0 | 9 | 23 | 0 | 18 | 0 | 5 | 0 |
| clear | 23 | 9 | 0 | 9 | 23 | 0 | 18 | 0 | 5 | 0 |
| earlier | 24 | 8 | 0 | 8 | 24 | 0 | 14 | 0 | 10 | 0 |
| later | 23 | 9 | 0 | 9 | 23 | 0 | 18 | 0 | 5 | 0 |
| lag | 23 | 9 | 0 | 9 | 23 | 0 | 18 | 0 | 5 | 0 |
| blind | 23 | 9 | 0 | 9 | 23 | 0 | 18 | 0 | 5 | 0 |
| solo | 32 | 0 | 0 | 0 | 32 | 0 | 0 | 0 | 0 | 0 |

| Arm | A sight ms | A launches | A misses | A transfer | A long | B sight ms | B launches | B misses | B transfer | B long |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active | 0 | 32 | 0 | 24 | 24 | 600 | 12 | 0 | 8 | 6 |
| aloneB | - | - | - | - | - | 600 | 0 | 0 | 0 | 0 |
| stride | 0 | 32 | 0 | 23 | 23 | 600 | 0 | 0 | 0 | 0 |
| fixedB | 0 | 32 | 0 | 23 | 23 | 600 | 0 | 0 | 0 | 0 |
| clear | 0 | 32 | 0 | 23 | 23 | 0 | 0 | 0 | 0 | 0 |
| earlier | 0 | 32 | 0 | 24 | 24 | 550 | 12 | 0 | 8 | 6 |
| later | 0 | 32 | 0 | 23 | 23 | 650 | 0 | 0 | 0 | 0 |
| lag | 0 | 32 | 0 | 23 | 23 | 650 | 0 | 0 | 0 | 0 |
| blind | 0 | 32 | 0 | 23 | 23 | none | 0 | 0 | 0 | 0 |
| solo | 0 | 32 | 0 | 32 | 32 | - | - | - | - | - |

### Open

| Arm | Clean | Invalid | Stop | No conclusion | A first | B first | A escape | B escape | Two actors | B near miss |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active | 32 | 0 | 0 | 0 | 32 | 0 | 17 | 0 | 15 | 2 |
| aloneB | 32 | 0 | 0 | 32 | 0 | 0 | 0 | 0 | 0 | 0 |
| stride | 32 | 0 | 0 | 0 | 32 | 0 | 20 | 0 | 12 | 4 |
| blind | 32 | 0 | 0 | 0 | 32 | 0 | 20 | 0 | 12 | 4 |
| solo | 32 | 0 | 0 | 0 | 32 | 0 | 0 | 0 | 0 | 0 |

| Arm | A sight ms | A launches | A misses | A transfer | A long | B sight ms | B launches | B misses | B transfer | B long |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| active | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 7 | 7 |
| aloneB | - | - | - | - | - | 0 | 0 | 0 | 0 | 0 |
| stride | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| blind | 0 | 0 | 0 | 0 | 0 | none | 0 | 0 | 0 | 0 |
| solo | 0 | 0 | 0 | 0 | 0 | - | - | - | - | - |

Sight is median time of first delivered observation among players seeing the ball.
The fixed and stride arms still record observations, which cannot change their requests.
The near, away and rotated cases keep B's initial root fixed.
The away condition has no sight for B on either block.
The inward and outward controls change the same starting separation to an approach and a departure in the lateral direction.

## Who intervened

The registered intervention requires full equality of A's pose and pre-commitment decisions, clean active and stride paths and a B touch absent or differently timed on stride.
The intervention need not be the first touch.
The count of held launches is stricter than equal choices that include declines.
In both pressure blocks A retained its whole pose and decision record on all 64 sides between active and stride.

| Block | Same A poses | Held A launches | Interventions | With A launched | B first gained | B first lost |
| --- | --- | --- | --- | --- | --- | --- |
| validation | 64 | 64 | 8 | 8 | 8 | 0 |
| broad | 64 | 40 | 6 | 0 | 2 | 0 |

The broad sample has six interventions but none against a launched A in the paired comparison.
These are real touches with a weaker interpretation.
In validation, B on the active arm touched first on 16 clean sides.
Deferring B's first frame or adding six ticks of transport reduces that to zero, even though some delayed commands launch.
Moving A's first capture to tick 4 reduces A's clean first touches from 44 to 28.
Changing A's transport instead to six ticks reduces them to 10.
These comparisons measure the effect of delivery and available motion.
No learning is involved.

## Responsive choices

The new facing-runner trials are independent of the pressure gate.
The first set uses a scheduled camera opening, with no feedback about the actual initial touch.
The second starts with both cameras open and a very early incidental deflection.
The open group requires a pre-contact image and subsequent evidence.
The first contact there is not an intentional transfer.
Both groups require a subsequent active toe action, at least two post-contact observations by the choice, a different contact from stride and no go when B acts alone.
Clean response controls matter because an invalid stride cannot establish a counterfactual.
An ordinary passive contact is never itself a response.

| Block | View or choice | Sides | Paired draws |
| --- | --- | --- | --- |
| return | changed | 12 | 6 |
| return | responds | 3 | 1 |
| return | both | 3 | 1 |
| return | long | 2 | 1 |
| open | early | 32 | 16 |
| open | causal | 7 | 3 |
| open | credit | 7 | 3 |
| open | long | 7 | 3 |

Return has 12 B launches, all at tick 13, and 10 clean two-actor paths.
Eight clean B actions followed fresh evidence, with three satisfying all of the counterfactual comparisons.
Two sides pass sustained support for both actors.
All 32 B-alone paths decline.
The first frame at tick 13 or the extra delivery tick eliminates launches, but stride still touches on five complete sides in those arms.
In the open group all 32 sides receive an early observation.
There are 15 later B contacts, of which seven are genuine later launches with credit.
Twelve later contacts also occur in the no-swing and blind controls.
No active pressure path contains a post-deflection decision leading to a later strike.
The nearby exchange happens after the two initial decisions.
The [external deadline test](VIEWER.md) explains why the delayed pair says nothing about a human reaction threshold.

## Credibility and support

This table pools matched conditions only to audit work and failure rates.
The rows are correlated and do not increase the number of independent starts.
Each unresolved path appears once with its earliest reason in [the failure record](failures.csv).
Additional columns keep the original chord, first 2 mm crossing, limb risk and any stop independently.

| Block | Paths | Complete | Missed residual | Ball and limb | Body stops | Raw impulses | Clean impulses | Repeat raw | Repeat clean | No conclusion |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| validation | 1024 | 924 | 50 | 44 | 6 | 1066 | 886 | 27 | 6 | 214 |
| broad | 1024 | 938 | 54 | 24 | 8 | 813 | 637 | 46 | 8 | 447 |
| return | 320 | 250 | 64 | 6 | 0 | 446 | 274 | 38 | 6 | 102 |
| open | 160 | 160 | 0 | 0 | 0 | 167 | 167 | 0 | 0 | 32 |
| overall | 2528 | 2272 | 168 | 74 | 14 | 2492 | 1964 | 111 | 20 | 795 |

The 14 stops all come from conservative limb envelopes.
None of the registered paths ended at a simultaneous entry, boot conflict or root crossing.
Constructed tests exercise those categories, and the close preliminary controls include unsupported symmetries.
Of 2,528 paths, 2,272 complete, 242 are invalid and 14 stop.
The 795 without a conclusion include 539 clean no-contact paths.
The articulated ball veto alone removes 65 formerly complete paths.
There are 82 ball and limb bounds warnings, of which 74 are the first failure.
The full chord reaches 2 mm of overlap in 64 paths, while 78 raw applied events exceed 2 mm of absolute gap error and 100 have zero fractional time.
A repeat means a player touches again in the same run.
A rapid event means adjacent contacts within 100 ms, including different players.
There are 230 rapid runs before exclusion and 114 among complete runs.
There are 211 clean exchanges involving both actors, and 23 instances of a later launched toe action after new evidence across all conditions, including repeated controls.
The [surface classification](residuals.csv) identifies 162 missed returns to the same landmark and six entries on the opposing runner in the frozen arms.
All six opposing entries are different conditions or mirrors of 9868816.
The additional sensitivity rows in that file stay outside the registered count.

The 4,544 player attempts have 2,258 requests, 2,124 admissions, 134 refusals, 2,284 declines including no-swing controls and two stops before a decision.
There are 305 launched misses on complete runs.
A raw miss after an invalid cutoff has no credit and stays out of that miss count.
Of 1,964 clean applied events, 1,439 pass immediate support and 525 fail.
Of these events, 1,015 pass the longer screen and 128 have insufficient history for that screen.
A total of 306 launched players lack through-contact support at their first contact on otherwise complete paths.
These contacts include incidental contacts and do not all arise during an active kick.
There are 1,134 qualifying transfer events, but only 1,132 player attempts earn transfer on their own first contact.
The long screen passes for 767 credited events.
The [player rows](attempts.csv.gz), [impact rows](contacts.csv.gz) and [arm totals](arms.csv) retain both definitions.

## Movement cost

The first screen follows the same material vertex within 3 mm of the turf with at most 5 mm horizontal span on the two samples bracketing impact.
The second keeps the same anchor and tests eight samples from k-3 through k+4 spanning 58.333 ms.
Marker motion during a rolling plant is a separate diagnostic and can greatly exceed the same-vertex span.
A missing vertex in the longer span fails that test if enough history exists.
The following distributions are over qualifying transfer events in all arms with a measurable value.
Braking uses each credited player's first contact.

| Quantity | N | Minimum | Median | Maximum |
| --- | --- | --- | --- | --- |
| Same vertex through impact, mm | 1134 | 0.0005 | 0.1388 | 4.9477 |
| Same vertex over longer span, mm | 1116 | 0.1081 | 1.6087 | 41.3551 |
| Near toe or heel drift, mm | 1134 | 0.0309 | 0.5877 | 20.7734 |
| Whole-plant toe drift, mm | 1134 | 5.6383 | 25.1437 | 28.4906 |
| Whole-plant heel drift, mm | 1134 | 27.7277 | 112.3124 | 123.3319 |
| Endpoint chord marker disagreement, mm | 1134 | 0.0064 | 0.0258 | 0.2126 |
| Exit toe braking, m/s^2 | 1132 | 133.6266 | 161.8965 | 194.3695 |

Every credited player attempt exceeds the 130 m/s^2 exit braking warning.
This includes all 44 side-specific primary clearances, which range from 140.778 to 177.735 m/s^2.
The value is a finite difference of toe velocity during the frozen exit window.
It cannot establish force, fatigue, balance or injury risk.
A credit establishes only the specified kinematic screen.

The [post-evaluation skin check](skin-audit.json) replays every primary clearance and verifies its trajectory fingerprint.
All 21,208 opponent boot pieces retain more than 141.4 mm of conservative clearance for a skin interpolated between the two actual endpoint poses.
The bound covers the original bind vertices using the maximum weighted bone radius, half the distance between Foot and ToeBase, the 0.11 m ball radius and a 0.05 mm numerical allowance.
The visible striking boot is a different issue.
At the exact proxy impact, 32 skinned boots have a gap above 2 mm and eight penetrate by more than 2 mm.
Only four are within 2 mm.
The range is -6.813 to +16.277 mm.
The frozen proxy itself has a worst absolute gap below 0.009 mm on those same hits.
No position, time, scoring threshold or outcome was changed after this audit.
This additional check cannot certify arbitrary interpolated animation, contact loading or the rest of the body.
