# Receiver perception handoff

Use branch `research/receiver-scanning` at `research/receiver-scanning/`.
The original 2v1 experiment is based on d09dee4.
The game imports no research code or weights.
The [measurements](results/standard.json), [protocol](protocol.md) and [evidence review](references.md) describe what was tested.
Open [viewer.html](viewer.html) offline, select Original gaze and choose Memory, Touch and End to see the difference between observation, intention and possession.

## Current player integration

The [3v3 switch and trace](integration/README.md) connect attention to the ordinary sensor, memory, decision and motor.
The optional `belief.gaze` is the achieved world bearing in radians at the observation tick.
The [3D replay check](integration/README.md#replay-and-rig-contract) verifies that the same bearing turns the head and upper spine on two learned recordings.
The ordinary match remains unchanged.
The [registered transfer test](integration/results.md) gave no clear advantage over torso vision and ball tracking on either opponent profile.
Leave the weights in research.
The 2816 evaluation minutes used one low-priority CPU worker and seeds 56310000-56310255 and 56320000-56320255.
Keep those seeds out of training.

## Full-pitch evidence

In the [recorded 11v11 minute](full-pitch/README.md), missing one update for a hidden runner changed an off-ball movement request in 255 of 8661 eligible sight-loss gaps.
The original controller matched 21064 unmodified requests first.
At 19.05 seconds an almost tied possession estimate switched a target by 45.55 m.
One tick later the requests agreed again.
Measure what the motor can actually execute before judging such changes.
This is a retrospective test with the original private sensor and team plan at 7000c8c.
The early recording did not enable trained scanning.

## Follow-up for the match and character sessions

Start with the [anticipation study](anticipation/README.md) and the default Anticipation replay.
Read the direction of visible movement, estimate a reachable meeting point with room to brake, then use remembered pressure to aim the boot.
Do not pass the kick direction or the defender's true coordinates into the receiver.
On 12,000 new standard starts the original receiver failed 3254 times, the new movement and original gaze failed 126 times and the revised learner failed 94 times.
The latter improved retention over tracking by 1.36 percentage points.
Changing only gaze on the old movement lost 168 possessions.
The [contact replication](anticipation/results/contact.json) supports the overall loss reduction across three physics revisions.
When the opening geometry concealed the pass direction, the effect shrank below twofold.
In [200 unchanged 3v3 matches](anticipation/match.md), only 36% of off-ball teammate opportunities in live play had a current line within ten degrees half a second ahead.
At 200 ms that rose to 64%, compared with 97% on restarts.
Update the estimate from motion and treat the early line as uncertain.
This is an observation check, without any trained player in the match.

Do not copy the turn count to the rig.
The revised player asked for both shoulders almost every time, even after finding the defender.
Use the rig's actual limits to constrain sensing before fitting again.
Delayed vision exposed slower first touches.
The [separate follow-through test](anticipation/touch.md) predicted the lateral deflection after feeling contact, raising quick control by 19.95 points on 4000 fresh combined starts without a clear change in retention.
The [First touch replay](viewer.html#touch) isolates that adjustment on three validation examples.
The original replays and gameplay remain unchanged.

The [run record](anticipation/README.md#run-history-and-seed-allocation) lists CPU, commands and all reserved seeds.
The follow-up is confined to this research directory and uses one low-priority CPU worker.
Future training needs fresh starts.

## Original gaze experiment

Give the player an independent gaze direction, a time-stamped record of sightings, and a physical action that can use them.
The strongest example was the second look.
With only the hidden defender reflected, the first observation was identical in 3337 eligible pairs.
By 800 ms the receiver looked to the opposite side in 2090 trials after an empty view and 302 after seeing the defender.
The [paired probe](results/probe.json) is exploratory.
An unseen first side was a guess.

On 12000 fresh passes, the selected player retained 8734 against 8506 for ball tracking and 8610 for a fixed early look.
Removing the ability to adjust the first touch erased the gain.
The effect grew against [lane cutters](results/cut.json) but did not transfer reliably to [trailing defenders](results/follow.json) or [short fast passes](results/fast.json).
Quick control got worse on the primary panel.
In a [sensor stress test](results/sensor.json), narrowing peripheral vision to 55 degrees per side, quantizing central measurements to 20 mm and delaying new samples by 100 ms together reversed the gain.
The learned player retained 1837 of 4000 against 1939 under ball tracking.
A [controlled change of run-up](results/challenge.json) also reversed the advantage on short approaches.
The main gain arose on [passes both arms received](results/audit.json), where 8589 of 9768 were retained versus 8344 with tracking.
Keep the frozen weights out of the match for now.

## Boundary for the match session

1. At the simultaneous 20 Hz observation tick, make one sensor and tracker per player.
   [capture](perception.ts) is the only partial-vision component that needs current object positions.
   Preserve the small-match occlusion test when extending its [sensor](../../src/small-match/perception/sight.ts) to use a gaze ray.
   Keep separate last measured positions, estimate ages, uncertainty and predicted positions per object ID.
   Apply the same rule to the ball and runners.
   With delayed observations, record the time the player saw the object and extrapolate from that time.
   Keep proprioception current.
   The drill distinguishes three known identities and omits occlusion.
2. Supply only the detached observation history and the player's own motion to the controller.
   [controller](policy.ts) owns a short history of empty views too.
   Its command every 200 ms is -1 or +1 for a shoulder, or 0 to track the **estimated** ball.
   [glance](perception.ts) limits rotation between samples.
   The current policy assumes a leftward pass view, a single marker, one teammate and a stationary starting ball.
   Re-express the features in player coordinates and test mirrored, rotated and crowded starts before any transfer.
3. Preserve the existing body and contact rules.
   [receive](players.ts) projects the incoming line and moves the target boot centre up to 25 mm toward the pressure side.
   This can send the ball into space on the other side.
   Both the movement and the actual impulse can fail.
   [play](drill.ts) calls the shared [motor](../../src/small-match/movement.ts) and [swept contact](../../src/small-match/rules/contact.ts).
   Never apply an extra accuracy bonus or penalty for looking.
4. The character rig now uses recorded gaze, torso angle and boot position.
   Check how much of a wide scan still needs eye movement after the head and upper spine reach their limits.
   The 400 degree per second cap describes combined gaze.
   Do not use it as a neck speed.
   Almost every completed turn that hid the ball missed just one image at 20 Hz.
   See the [timing caveat](references.md) before using the replay for animation.
   Feed any real constraint back through the same sensor before comparing again.
   Rendered animation and spectator-only truth must stay outside decisions.

## Next test

On [seed 42](integration/results.md#one-changed-run), changing only the age of a teammate's sighting from 1.05 to 0.95 seconds shifted a support target by 2.73 m.
In three development cases the age of an earlier sighting changed defensive cover too.
Test how uncertainty affects both decisions before investing in a larger policy.
Measure clean receptions, possession after the first challenge, defensive turnovers, forward progress and processing cost together.
Include a shorter run-up and a marker who trails the receiver.
Measure the physical spread of first touches in the new motor before training.
Verify that the visual precision, sensor delay and joint limits still leave a usable action.
A larger sample of this 2v1 cannot answer those transfer questions.

From the repo root in Bash with Node 24 or newer, the fast checks need no Python.
The [reproduction script](reproduce.sh) also reruns the held-out panels.
Pass `all` to include training in an isolated CPU environment.

```bash
source cloud/env.sh
lab=research/receiver-scanning
node --test "$lab"/*.test.ts
```
