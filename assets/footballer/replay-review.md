# Reviewing player movement in a replay

Start with the player and match clock. A poor stride and a poor strike can
look similar in a wide shot, but they have different inputs.

## What ships

[PR 312](https://github.com/tony-ng-vn/Footbal-Manager/pull/312) added the
[editable player](techniques.blend), [exporter](techniques.py) and
[match asset](../../src/body/athlete.bin). See [export and licensing](techniques.md)
before editing. Use the 11v11 viewer for visual review. The body sandbox
still builds its own procedural player.

1. Check the browser for the warning "Using the procedural footballer".
   A match can still show 22 players after the fitted download fails.
   Compare the source export with Git, since the production pack changes
   its bytes. The source Git blob for this review was
   `56f5727409617d4e1e2111a950b36ca79c6cffe7`.
2. Check the player's recorded strikes and touches. A resolved boot lets
   [performances](../../src/body/techniques.ts) select a take for that foot.
   The viewer estimates the technique from nearby samples. A pass request
   alone cannot start an action.
3. For off-ball movement, inspect the stride from
   [actions.bin](../../public/motion/actions.bin), the recorded phase,
   the support target and the final ankle in that order. The recording
   supplies root travel. Even at peak action weight the viewer blends the
   authored hip and leg rotations at 55% before the
   [leg solver](../../src/body/animation.ts) places the feet.

## City 8 at toe-off

The film-room walkthrough used the baseline renderer pinned to `fa97be1a`.
Its optional torso-lean comparison was off. The same target movement
reproduced directly on main at `b6d432ef`. The film's player asset matched
the source blob above. In the opening passage City 8 runs without touching
the ball. City 7 strikes at 13.443 seconds and City 6 touches at 14.772
and 15.359. Looking for a kicking clip on City 8 would miss the problem.

To reproduce without the film-room files, open
`/eleven.html?seed=83167` and follow `home-8` from 12.50 to 19.45 on the
**match clock**. For exact measurements, use [record and Archive](../../src/eleven/recording.ts)
with `reference(83167)` and `packetRows`. Append through at least tick 599.
Use [strip](../../src/eleven-view/presentation.ts) and
[matchPlayers](../../src/body/match.ts) to prepare each strip and sample
`reel.pose(tick - first)` at one third of a tick per step. This samples
the viewer at 60 Hz from a 20 Hz recording. The 25 fps walkthrough contains
pauses and seeks, so its frame numbers are unsuitable for this comparison.

Measure horizontal travel of the same right ankle target across each
pair of samples, first just before and then just after
[separateFeet](../../src/body/contacts.ts). The last column gives the
right foot's support weight at the end of the interval.

| Match seconds | Before separation | After separation | Support |
| --- | ---: | ---: | ---: |
| 14.7000 to 14.7167 | 0.0 cm | 0.0 cm | 1.00 |
| 14.7500 to 14.7667 | 4.5 cm | 17.0 cm | 0.87 |
| 16.3833 to 16.4000 | 2.7 cm | 12.6 cm | 0.92 |

In both releases the final ankle follows the target. The lateral correction
grows quickly as the shoe clears the turf, while the foot is still carrying
most of its support weight. The first interval is a stable control. This
isolates one source of visible sliding. It does not establish the cause of
every awkward movement in a match.

When evaluating a change, compare both releases at the same camera and
speed. Keep the stable plant, check that the ankles can still pass without
crossing and verify reverse seeks. Recheck an actual strike on each foot
with [the player tests](../../tests/techniques.test.ts). Keep the ball path,
player positions and event times identical.

## Reviewing the authored actions

Use the same shape, camera, kit and exposure on both sides of a comparison.
In Blender, select the action with the `_L` or `_R` suffix. The Focus frames
below are zero-based within each 60 Hz action. Scrub through the load and
recovery as well as the moment of impact. These are animation cues. They
cannot establish which surface touched the ball in the simulation.

| Action | Focus | What to inspect |
| --- | ---: | --- |
| InsidePass | 37 | The hip opens early and the heel leads through the target line. |
| CurvePass | 48 | The approach angles in and the instep sweeps across the body. |
| PowerShot | 45 | The heel loads high, the knee leads and the player lands on the kicking foot. |
| OutsidePass | 38 | The toes turn inward as the foot moves out. |
| Chip | 36 | A short backswing ends with the toes lifting under the ball. |
| Volley | 45 | The torso counterbalances the elevated swing. |
| Cushion | 41 | The knee softens and the receiving foot gives ground. |
| Carry | 32 | A compact toe-down push leads straight into a running step. |
| InsideCut | 39 | The hips lower and move across the support foot. |
| SoleDrag | 39 | The sole draws back as the shoulders turn toward the exit. |
