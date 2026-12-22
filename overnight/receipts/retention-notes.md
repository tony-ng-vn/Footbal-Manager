# A touch and the next play answer different questions

This is a check on labels in the original game.
No new matches, decisions or scores were generated here.
The six archived event files match the six new reference runs by SHA-256.
The two relabelled variants match their own archived digests.
They reuse the same six starts.

Use `retention-v2-*.json` and `retention.py`.
The first analysis in `retention-base.json` and `retention-v1-rejected.py` is withdrawn.
While varying the outcome definition, the initial contact count unexpectedly changed.
One synthetic example showed an early control signal by the passer can predate the next physical touch.
The first script had stopped looking, missing that next contact on 142 of 6,466 attempts.
The revised script finds both events independently and checks that the physical contacts stay the same with a different definition of a later action.
The `opp_first_ours_later` field excludes the nine cases with a later opposing touch after the passer had already settled the ball.

## The count

Every actual pass release is in the denominator, including losses, weak kicks and restarts.
The first touch and the first control signal or later powered strike are followed for four seconds from the release or to the next interruption, whichever comes first.
The control signal is the existing 0.2 s proximity test described in src/small-match/engine.ts at the reviewed commit.
It does not confer possession.
A powered strike can be poor even when intentional.

| Game | Pass strikes | Opponent touches next | Our side acts after that touch | Teammate touches next, rival acts | First action unresolved |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original six | 6466 | 1483 | 259 | 244 | 287 |
| Ends reversed | 6482 | 1468 | 219 | 268 | 281 |
| Whole plans exchanged | 6423 | 1434 | 234 | 231 | 288 |

In each of the original six matches there were 37 to 43 teammate touches followed by the rival acting first.
The first 30 seconds of each match yield 45 passes, five opponent touches and six opposing control or strike events under this method.
On seed 83167 the pass from Home 10 at 103.247 s grazes Away 8 at 105.005 s.
Home 11 registers control at 105.325 s.
On 2201, Away 9 receives at 8.520 s but Home 10 strikes at 10.692 s.

## Limits that change the decision

Requiring a powered act alone increases teammate-then-rival cases to 457, with 892 unresolved rather than 287.
A two-second limit leaves 2,331 unresolved and a six-second limit leaves 81.
The result supports retaining contacts and the follow-up as separate evidence.
It does not establish who kept the ball over a possession or whether a new forecast improves play.
No percentages should be treated as independent human observations.
Use the same window and status definitions in comparisons and retain disagreements.

From this folder run `python3 -B retention-tests.py` for controls.
For an independent reproduction, copy the scripts and reference24.jsonl to a new sibling of receipts inside this project directory and run `python3 -B retention.py base flip swap` there.
The reader expects the original audit folder beside this project and refuses to overwrite an existing output.
Run active checks with the shared limiter.
