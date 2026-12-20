# Receiver perception handoff

Use branch `research/receiver-scanning` at `research/receiver-scanning/`.
This is an isolated 2v1 experiment based on d09dee4.
Nothing in the game imports it.
The [measurements](results/standard.json), [protocol](protocol.md) and [evidence review](references.md) describe what was tested.
Open [viewer.html](viewer.html) offline, select Original gaze and choose Memory, Touch and End to see the difference between observation, intention and possession.

## What is worth carrying forward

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
4. For the character session, expose achieved gaze, torso angle and boot point from the recorded frame.
   Split the achieved ray between eyes, neck and torso under the rig's joint limits.
   The 400 degree per second cap describes combined gaze.
   Do not use it as a neck speed.
   Almost every completed turn that hid the ball missed just one image at 20 Hz.
   See the [timing caveat](references.md) before using the replay for animation.
   Feed any real constraint back through the same sensor before comparing again.
   Rendered animation and spectator-only truth must stay outside decisions.

## Next test

Compare unchanged 3v3 teams with and without independent gaze using identical starting seeds and reversed sides.
Report clean receptions, possession after the first challenge, defensive turnovers, forward progress and processing cost together.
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
