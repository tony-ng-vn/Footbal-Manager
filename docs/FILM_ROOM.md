# Watch a run with the staff

From a fresh checkout use Node 24 or later, run `npm ci` once and start with
`npm run film`. This opens [the play](http://127.0.0.1:4189/eleven.html?seed=83167&passage=250)
in a WebGL 2 browser. Use `npm run film -- --no-open` to print the address.
No match download or model account is required to watch or edit.

## Watch first

Let play run from 12.50 to 19.90. Follow the light blue number 8 just below
the centre circle. Watch his feet as he turns, then look at red 10. City 8
does not touch the ball in that stretch. Press **V** or move the pointer and
choose **Film room**. It is fine to let the passage finish before opening review.

The default **Offline demo** understands a small vocabulary and the buttons
work without a model. Choose **Ask Codex** to use a signed-in local Codex CLI.
The active match, selected players and earlier questions stay in the browser.
You can type follow-ups that refer to the current player and lane.

1. Choose **The run beside City 6** at 16.80. Ask "Why did we get trapped here?"
   Watch the rewind to 15.15. Choose **Play through**. Red 10 closes from
   8.16 m to 1.33 m away from City 8. Closing space does not establish a turnover.
2. Ask "When did that pass disappear?" The straight line between 6 and 8 was
   tightest at 16.50 and opened up again. It is a proposed pass. Ask "Could
   the passer see the run?" to check City 6 at the question time. His 16.80
   record for 8 was 0.75 s old. The viewer can verify a corresponding fresh
   record at 16.05. Open **Player evidence** to see the recorded decision.
   A player appearing in that record cannot prove he recognised the lane.
3. Select the first passage again. At 16.80 ask "Move him three metres wider."
   City 8 gains 0.56 m of room and moves 2.25 m farther from the ball. Try the
   same move at 16.60. Drag the dotted shirt, revise it, or choose **Undo**.
   Only the drawing moves. The defenders have not reacted to a simulated change.
4. **Save team talk** keeps one annotated moment for that seed in this browser.
   **Clear** removes marks. **Reopen** checks the saved picture, time and shirts
   before restoring the drawing. **Original** plays the unedited passage.
   **Back to match** returns to the original time, camera, player and play state.
5. From the first passage choose **Find another**. Watch before revealing the
   difference. It compares controls under pressure with a nearby option, then
   checks who else touched the ball in the next 1.5 seconds. When there is no
   close match with a different result it says so. For a fresh test, use
   **Watch an unfamiliar passage**. This opens seed 20261220 in a separate tab.
   Try to spot the closing player before asking for help.

Click any shirt, ask "Stick with him instead", change speed, scrub or pause.
The next question uses that selection. **Look for** picks a second shirt.
Picking another passage, moving the playhead, changing players or cancelling
invalidates a pending answer. Use **Esc** to cancel, exit the movement comparison
or return to the game. V also works in the regular 11v11 viewer. It reviews the
playable portion of that match, including when the worker is still recording.

## Compare the movement

Choose **Compare movement**. Watch both versions at 1x in the same touchline
view. Choose **A**, **B** or **Tie**, then **Reveal**. Reverse the order to
try again. The identity is randomised on entry and a vote is local to the review.
There is no viewer preference result.

<details>
<summary>What changed, including the adverse examples</summary>

**When City 8 changes his run** takes you to 14.00. Ask "Why did he change
his run?" and play through from 13.45. His recorded request moves from
support to receive at 13.60, chase at 13.80 and support at 14.00. City 6
enters his fresh observations by 14.00. The evidence cannot establish motive.

The first awkward change is near 13.50. The direction of travel and the body
turn separate. At 13.75 the player travels almost backwards at 4.15 m/s while
the rig still gives much of the weight to forward strides. See the
[separate movement trace](../research/experiments/results/replay-turn/README.md).
A convincing backward stride remains unresolved.

The isolated change is later. During heel lift the foot-clearance correction
could move an ankle sideways while the foot still carried weight. The new
version reduces that part of the correction when the other foot is airborne.
Ordinary play and review use this same rule. Only the blind comparison can
select the previous fit. This changes the pose. All movement requests, paths,
ball physics and actual contact events still come from the same worker.

At 60 Hz the largest horizontal movement of the right ankle over six consecutive
steps beginning at 14.767 fell from 17.00 to 14.42 cm. At 16.400 it fell from
12.64 to 11.63 cm. Some neighbouring steps got larger, including 10.48 to
12.49 cm at 14.783. At 14.700 the two poses agree. The tests compare both
ankles of the contacting player at 99 touch and strike instants over two
bounded recordings. They do not certify every pose during a contact blend,
boot mesh intersection, visual preference or learning transfer.

</details>

## How the pieces connect

The short launch uses the regular worker and stops it after the first 29.95 s
plus packet and camera padding. The [review](../src/eleven-view/film/room.mjs)
borrows the current canvas, [presentation](../src/eleven-view/presentation.ts),
[inspector](../src/eleven-view/inspector.ts) and archive. A new rendering path
or a saved copy of the match is unnecessary.

The [local adapter](../tools/film/adapter.mjs) runs only with `npm run film`.
It accepts one short question at a time on loopback. If the switch is disabled,
check `codex login status` for an existing ChatGPT sign-in and reopen review.
The signed-in request uses the normal account allowance. Only the typed
question and fixed translation instructions go to Codex. The model requests one
bounded action. The viewer validates the scene, time, players and revision,
then derives every football fact from the archive. Standard builds and a plain
match server offer the offline controls. No private recordings or account data
are required in the repository.

The [fitted player and action guide](../assets/footballer/replay-review.md),
[turn example](../research/experiments/results/replay-turn/README.md) and
[tactical assistant evidence](../research/tactical-assistant/windows.md)
describe the related work. The tactical study remains an offline experiment.
Its scores do not drive the players or answer film room questions.

### Checks

The first two checks exercise real match evidence and the fitted rig. The
browser check uses a delayed test response and two real worker recordings.
Set `GAME_CHROMIUM` to the installed Chromium or Chrome executable when needed.

```sh
python3 tools/compute.py --lane check -- npm run test:film
python3 tools/compute.py --lane check --each 83167 --each 20261220 -- node tools/film/steps.mjs
python3 tools/compute.py -- npm run test:film:browser
python3 tools/compute.py --lane check -- npm run build:match
python3 tools/compute.py -- npm run test:film:browser -- --built
```
