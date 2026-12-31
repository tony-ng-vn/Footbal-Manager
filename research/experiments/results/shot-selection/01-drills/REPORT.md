# Offline shooting calibration on regulation 11v11

Historical experiment. See the [current integration notes](../README.md) for scope and later changes.

**Use 16 m/s as a regular-shot test point and 19 to 21 m/s as a prepared power test range.** Keep the 12 m/s option for placed finishes. Raising every request removes placed finishes in this controlled panel. These are sensitivity points for the game's existing impact model, not measured athlete limits. No change to main or C4.2 is proposed here.

The local panel contains 480 starts at six capacities. The 21 m/s case was added after seeing the five original results. Each setting uses 384 corner-priority drills and 96 ordinary-choice checks, with both teams. Private decisions, the live motor and actual contacts remain separate. The [method](method.md) describes the match setup, capability assumptions and measurement limits.

## What the motor delivered

In the corner-priority panel 352 starts issued a shot request. The same 320 struck at every setting, 32 made a passive touch and 32 selected a carry. The last two groups were rushed. Speeds are m/s. Delays are ms. Foot and launch are medians across the shots. Minimum is from rest with uninterrupted support. Full delay is observed only among strikes that reached the request. Contact delay is measured from the first shooting command.

| Request | Full / 320 | Minimum | Full delay | Contact delay | Foot | Launch | 11 to <18 | 18 to <25 | 25 to 30 | >30 to 38 | >38 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 12 | 320 | 250 | 366.67 | 524.3 | 12 | 16.89 | 320 | 0 | 0 | 0 | 0 |
| 16 | 192 | 316.67 | 433.33 | 524.3 | 16 | 22.23 | 0 | 320 | 0 | 0 | 0 |
| 19 | 192 | 366.67 | 483.33 | 524.3 | 19 | 26.45 | 0 | 128 | 192 | 0 | 0 |
| 21 | 192 | 400 | 516.67 | 524.3 | 21 | 29.27 | 0 | 128 | 192 | 0 | 0 |
| 22 | 128 | 416.67 | 491.67 | 524.3 | 21.5 | 30.27 | 0 | 128 | 0 | 192 | 0 |
| 27 | 128 | 500 | 575 | 524.3 | 21.5 | 30.27 | 0 | 128 | 0 | 128 | 64 |

### Median boot speed by approach

| Profile | 12 | 16 | 19 | 21 | 22 | 27 |
| --- | --- | --- | --- | --- | --- | --- |
| set | 12 | 16 | 19 | 21 | 22 | 27 |
| tight | 12 | 15.5 | 15.5 | 15.5 | 15.5 | 15.5 |
| jog | 12 | 16 | 19 | 21 | 21.5 | 21.5 |
| incoming | 12 | 14.5 | 14.5 | 14.5 | 14.5 | 14.5 |
| rolling | 12 | 16 | 19 | 21 | 22 | 27 |
| rush | - | - | - | - | - | - |

### Median launch by approach

| Profile | 12 | 16 | 19 | 21 | 22 | 27 |
| --- | --- | --- | --- | --- | --- | --- |
| set | 16.89 | 22.53 | 26.75 | 29.57 | 30.97 | 38.01 |
| tight | 16.89 | 21.82 | 21.82 | 21.82 | 21.82 | 21.82 |
| jog | 16.89 | 22.53 | 26.75 | 29.57 | 30.27 | 30.27 |
| incoming | 17.36 | 20.88 | 20.88 | 20.88 | 20.88 | 20.88 |
| rolling | 16.6 | 22.23 | 26.45 | 29.27 | 30.68 | 37.72 |
| rush | - | - | - | - | - | - |

### Median request-to-contact time in ms

| Profile | 12 | 16 | 19 | 21 | 22 | 27 |
| --- | --- | --- | --- | --- | --- | --- |
| set | 638.46 | 638.46 | 638.46 | 638.46 | 638.46 | 638.46 |
| tight | 300.28 | 300.28 | 300.28 | 300.28 | 300.28 | 300.28 |
| jog | 524.3 | 524.3 | 524.3 | 524.3 | 524.3 | 524.3 |
| incoming | 433.5 | 433.5 | 433.5 | 433.5 | 433.5 | 433.5 |
| rolling | 732.2 | 732.2 | 732.2 | 732.2 | 732.2 | 732.2 |
| rush | - | - | - | - | - | - |

The motor uses the time available before contact. It does not defer impact to finish winding up. Overall contact time barely changed even when the minimum to charge the swing doubled. The set state can wait long enough for all six settings. The tight approach reaches the ball too early, incoming deliveries also interrupt preparation, and the jog tops out at 21.5. The 27 m/s stress test just exceeds 38 m/s on all 64 set starts. Preserve the adverse cases and inspect actual launch instead of silently clipping it.

## Goalkeeper exposure

All 320 free paths would cross directly without intervention. These are deliberately favorable lanes. Median window is flight to the whole-ball goal boundary. Margin is optimistic time to spare. Paired change is the median difference in margin versus 12 m/s on identical starts. The last columns count actual first keeper contacts and direct goals. At baseline one other player intervened.

| Request | Window ms | Margin ms | Paired change ms | Negative margins | Keeper first | Direct goals |
| --- | --- | --- | --- | --- | --- | --- |
| 12 | 1379.51 | 665.12 | 0 | 40 | 239 | 80 |
| 16 | 959.38 | 339.5 | -300.46 | 72 | 212 | 108 |
| 19 | 837.61 | 248.71 | -400.43 | 96 | 192 | 128 |
| 21 | 756.37 | 210.39 | -425.26 | 108 | 180 | 140 |
| 22 | 725.98 | 188.87 | -440.13 | 108 | 172 | 148 |
| 27 | 671.95 | 147.44 | -470.68 | 124 | 148 | 172 |

### First keeper contacts out of 80 by depth in metres

| Depth | 12 | 16 | 19 | 21 | 22 | 27 |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| 14 | 80 | 52 | 32 | 24 | 24 | 24 |
| 18 | 80 | 80 | 80 | 76 | 68 | 44 |
| 24 | 79 | 80 | 80 | 80 | 80 | 80 |

### Median keeper margin in ms

| Depth | 12 | 16 | 19 | 21 | 22 | 27 |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | -7.27 | -101.91 | -141.85 | -146.55 | -147.28 | -171.34 |
| 14 | 442.64 | 185.27 | 117 | 71.86 | 54.23 | 10.87 |
| 18 | 879.73 | 492.4 | 376.46 | 301.05 | 281.12 | 257.74 |
| 24 | 1716.44 | 1035.38 | 808.02 | 692.99 | 657.81 | 630.46 |

Ten metres is already a floor for keeper contacts. Fourteen metres separates the middle settings. At 24 m the policy aims closer to goal center and keepers already reach nearly every shot. Do not fit keeper speed to these counts. At 14 m the margin fell from 443 ms at 12 m/s to 72 ms at 21 m/s, while first keeper contacts fell from 80 to 24 out of 80. The keeper's actual line, acceleration, line of sight and collision matter even with nominal time to spare.

## Ordinary option ranking

The ordinary subset keeps shooting-lane geometry but removes the preference for a corner shot. Counts refer to all 96 starts per setting. In particular, comparing made shots alone would miss carries.

| Request | Shots | Carries | Below 11 | Placed | Regular | Powerful | >30 to 38 | >38 | Keeper first | Direct goals |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 12 | 20 | 76 | 4 | 16 | 0 | 0 | 0 | 0 | 4 | 16 |
| 16 | 20 | 76 | 4 | 0 | 16 | 0 | 0 | 0 | 4 | 16 |
| 19 | 20 | 76 | 4 | 0 | 0 | 16 | 0 | 0 | 4 | 16 |
| 21 | 20 | 76 | 4 | 0 | 0 | 16 | 0 | 0 | 4 | 16 |
| 22 | 20 | 76 | 4 | 0 | 0 | 0 | 16 | 0 | 4 | 16 |
| 27 | 20 | 76 | 4 | 0 | 0 | 0 | 8 | 8 | 4 | 16 |

The four late shots in the ordinary set switched from a 4 m/s carry to shooting with about 65 ms left. They reached 8 m/s and launched at about 10.92 m/s. The [command audit](inherited.csv) confirmed the existing 4 m/s swing on all five original settings. That preparation predates the shooting command.

The separate 12 m/s risk estimate in the planner was held constant, so this is a test of execution under existing choices. A real match includes defended lanes and other alternatives. A better next comparison would vary requested effort for the same player and verify it on less favorable pre-decision match states before considering keeper or ground changes.

[Original protocol](protocol.md) | [Exploratory check](followup.md) | [Methods](method.md) | [Grouped data](summary.csv) | [Input verification](source-check.txt) | [Checks](check.txt)
