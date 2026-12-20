# One minute of autonomous 3v3

**All 64 games finished and replayed exactly.** Keeping the ball is still difficult. Only 146 of 688 passes in open play met our strict test for a direct reception. That leaves plenty to improve before adding players.

[Watch in Match Lab](../../../docs/match-lab.md) · [First results by seed](first-panel.csv) · [What we changed](../continuity/touch.md) · [Experiments 001–003 and sources](../continuity/README.md)

## Try it

From the repository root with Node 24, use the existing Match Lab at `/?seed=42` or check the same game without opening a browser.

```bash
source cloud/env.sh
node simulation-engine/three.ts 42
node simulation-engine/three.ts 1 12
```

The arguments are the first seed and number of games. Each game runs twice with fresh memories. See `artifacts/small-match/minutes-42-42.json` for the single-game report. A warning gives a moment to inspect. A failed replay or match check makes the command fail.

At [5c7b960](https://github.com/tony-ng-vn/Footbal-Manager/commit/5c7b960), Cobalt #8 intercepts at 5.08 s and passes to #9. Amber #8 shoots at 45.83 s and scores at 46.45 s. Wait for the teams to return. Cobalt kicks off at 52.69 s. The match ends 1–0. We checked the six positions, ball and score against Node on all 1,201 displayed ticks. The full recordings, including decisions and observations, matched in Node and Chromium for seeds 1, 42, 77, 79 and 319. Compare the same build across runtimes. A change in behavior can legitimately change the score.

## First 64 games

We froze that version and ran `node simulation-engine/three.ts 5100 64` once according to the [protocol](protocol.md). Each opening counts once. All 64 ball paths differed across seeds. Each of the six players uses separate observations and short memories with hand-written decisions. The pitch has two goals and no keepers. No trained policy controls this match.

| In 64 minutes | Amber | Cobalt | Games with at least one |
| --- | ---: | ---: | ---: |
| Pass strikes | 459 | 470 | 64 |
| Direct receptions | 126 | 132 | 63 |
| Direct from open play | 76 of 345 | 70 of 343 | 58 |
| Losses of settled control | 250 | 229 | 64 |
| Shots | 146 | 170 | 64 |
| Goals | 41 | 37 | 48 |
| Restarts including kickoff | 131 | 143 | 64 had another restart |

When Amber opened, goals totaled 22–18. When Cobalt opened, goals totaled 19–19. Both sides shot in 36 games and both scored in 21. These figures do not establish fairness or realism.

A [direct reception](../evaluation/protocol.md) requires a different teammate to take control within two seconds, at least two metres to first touch and no other intervening contact. A slow pass or first-time combination can miss this test. Another 88 passes ended in a teammate recovery, 60 in the passer's control, 211 in opponent control and 312 without settled control before another strike, stoppage or full time. Of 1,629 strikes, 35 occurred after the player stopped asking to kick. All 35 still had a swing in motion under the predeclared rule.

| Per game | Median | Shortest | Longest |
| --- | ---: | ---: | ---: |
| Ball live | 48.83 s | 40.80 s | 56.95 s |
| Longest restart | 3.95 s | 1.70 s | 6.40 s |
| Longest live spell inside half a metre | 1.68 s | 1.10 s | 4.35 s |

## Three moments from the first game

In seed 5100 the same physics allowed both a failed pass and a successful one.

- **7.749 s** — Amber #8 aimed ahead of #9. The boot reached the requested 5.30 m/s, sending the ball away at 7.36 m/s. #9 touched it at 8.554 s. Cobalt #9 struck at 9.850 s before Amber established control.
- **20.084 s** — Cobalt #7 shot at 16.89 m/s. The ball crossed the line at 20.932 s. The referee placed it for Amber at 20.950 s.
- **33.603 s** — On a goal kick, Cobalt #7 led #9 by 0.60 s. The boot reached the requested 6.28 m/s and the ball left at 8.83 m/s. #9 touched at 34.460 s and controlled at 34.667 s.

## What still looks wrong

All 64 games raised a rapid-contact warning. Nine also had contacts concentrated on one player and one restart lasted over six seconds. On closer inspection, the busiest tenth of a second in a typical game had 13 contacts. In 50 of 64 such windows there was no powered kick. In seed 5107, two feet registered 26 contacts around 46.41 s while the ball moved only 5.5 cm from the first contact.

The last four columns in the [results](first-panel.csv) are exploratory. They count players and powered strikes in the busiest window, maximum ball displacement from its first contact, and deep overlaps across the whole minute. A deep overlap means the effective boot centre was within 11 cm of the ball centre in a live 20 Hz sample. There were nine such samples in six games, at most two in a row. This measures simplified contact geometry. The visible character is a separate animation.

Next, reproduce close challenges on **development** openings and check how the foot responds when its path is blocked. Keep the independent ball and identical constraints for everyone. Preserve this first panel. Seeds 6100–6163 remain unused.

## Timing

One low-priority worker pinned to one CPU on a shared Xeon Platinum 8573C, four CPUs of quota, Node 24.22.3. The one-minute load average went from 1.47 to 1.41. We warmed up on seeds 1–12, then repeated the same twelve five times. Numbers are medians and ranges of per-game averages.

| Work for a minute of play | Median | Range |
| --- | ---: | ---: |
| Generate the replay with `play` | 122 ms | 119–129 ms |
| Include private observations with `watch` | 247 ms | 235–258 ms |
| Generate twice, compare and audit | 306 ms | 293–325 ms |

The full 12-game check took 3.67 seconds (3.52–3.90). A separate Node CPU profile on the twelve games found the most samples in [evaluating support positions](../../../src/small-match/team.ts) with 299 of 1,858. No rendering or model training is included.

In a separate browser check on the original wide viewer at `5c7b960`, before the new broadcast camera, we launched fresh Chromium processes with WebGL 2, SwiftShader and a 1280×800 viewport. After one warm-up, five visits to seed 42 took a median 219 ms (203–226) to launch the browser and a further 3.24 s (2.55–3.47) from navigation to observed play on the Vite development server. The first 3.5 seconds of playback averaged 6.55 animation callbacks per second at the median (6.45–6.64). The match clock advanced at 0.99–1.01 times wall time. Cloud software rendering can look choppy even when the simulation is fast. Capturing every frame separately does not measure live playback speed.
