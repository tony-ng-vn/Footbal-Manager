# Shots that hit the goal frame

**Watch opening 383 at 25.175 seconds.** Home #9's shot clips the inner edge of the post and crosses the line at 25.491 s. Previously this ball went out at 25.202 s. In 399, a different shot hits the front of a post at 7.044 s and returns to play. In 42 the entire 1–1 replay is unchanged.

The swept ball now meets the rectangular posts and crossbar already drawn in Match Lab. For each free interval the earliest boot, solid surface or whole-ball line crossing wins. The simulation rechecks the remaining time after each rebound. Hitting the frame does not credit a player, hand over possession or award a goal. If the ball stays trapped against a face, it can share pressure with the boots already touching it.

## Replay contract

`play(seed)` and `watch(seed)` may return `frameHits`. Each entry holds `time` in seconds, `part` equal to `'post'` or `'bar'`, and `position` at impact. Coordinates are metres, with z measured from turf to the bottom of the ball. A viewer can draw through these intermediate points between 20 Hz samples. This list is absent when the ball never hits the frame. Player and boundary events keep their existing meanings. No viewer files changed.

## Checks

Compare [a3c46b2](https://github.com/tony-ng-vn/Footbal-Manager/commit/a3c46b2) and [d53673a](https://github.com/tony-ng-vn/Footbal-Manager/commit/d53673a) under [the transfer protocol](protocol.md). One low-priority CPU worker ran paired 60-second matches in alternating order. The development run used 361–424 and took 24 seconds. The independent run used 2200–2327 and took 54 seconds elapsed including replay checks. Simulation CPU time was 27.8 seconds before and 27.0 seconds after on that run.

| What happened | Development | Independent |
|---|---:|---:|
| Starts | 64 | 128 |
| No collision and exactly equal replay | 54 | 106 |
| Changed before the first collision | 0 | 0 |
| Post contacts | 11 | 23 |
| Crossbar contacts | 0 | 0 |
| Games with a changed final score | 5 | 12 |
| Audit or last-player attribution failures | 0 | 0 |

For the 23 independent impacts, the next event was 12 touches, five outs, three goals and two control observations. One happened just before time expired. Total goals were 125 in each version, despite individual games changing.

The isolated sweep check found no missing or spurious collisions in 39,299 eligible chords. The post/bar seam passed 17,010 additional probes. A prototype hit its iteration limit in 1,141 of 30,000 artificial one- and two-foot pressure cases. A contact shared with an already loaded face removed those failures on the same starts. The committed test includes a compact example. Reversing the pitch on 40,000 near-post cases produced no asymmetric outcome. Node matched Chromium on 336 isolated trajectories, 222 involving impacts, plus 15 complete match replays. All 24 continuations in five further matches agreed on frames, player events and impacts after the cut.

The 0.72 rebound and 0.24 friction coefficients are provisional. The current ground-focused players did not naturally hit the bar. Crossbar evidence comes from constructed shots. There is no net simulation or player-body response to posts in this change.

```bash
source cloud/env.sh
node --test tests/small-frame.test.ts tests/small-engine.test.ts
node tests/small-runtime.mjs 42 383 399
node --input-type=module -e "import { play } from './src/small-match/index.ts'
for (const seed of [42, 383, 399]) {
  const match = play(seed)
  console.log(seed, match.frameHits, match.frames.at(-1).score)
}"
```
