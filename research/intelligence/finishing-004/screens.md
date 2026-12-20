# Does the frozen player still finish against different defensive cover?

**Match practice retained its advantage under both types of cover.** The [frozen method](https://github.com/tony-ng-vn/Footbal-Manager/tree/0bdee6d6b5cb3170f0b1bdce8d3dda4608b46151/research/intelligence/finishing-004) passed validation and repeated the result in 889 separate opportunities. All three players started from the same observation and target within each opportunity.

| Stage | Cover | Chances | Direct goals with match practice | Equal drills | Ordinary play |
| --- | --- | ---: | ---: | ---: | ---: |
| Validation | Higher | 242 | 38 | 20 | 8 |
| Validation | Deeper | 258 | 30 | 21 | 13 |
| Confirmation | Higher | 408 | 72 | 37 | 17 |
| Confirmation | Deeper | 481 | 57 | 41 | 31 |

A rescue is a direct goal only the match-practice player scored. A loss is a direct goal only the comparison player scored. Percentage points use all chances in the row above. Intervals cluster opportunities from the same starting seed together.

| Stage | Cover | Compared with | Rescued | Lost | Gain in percentage points and paired 95% interval |
| --- | --- | --- | ---: | ---: | ---: |
| Validation | Higher | Equal drills | 21 | 3 | +7.44 [+3.13, +11.75] |
| Validation | Higher | Ordinary | 32 | 2 | +12.40 [+7.95, +16.84] |
| Validation | Deeper | Equal drills | 12 | 3 | +3.49 [+0.52, +6.46] |
| Validation | Deeper | Ordinary | 23 | 6 | +6.59 [+3.07, +10.11] |
| Confirmation | Higher | Equal drills | 42 | 7 | +8.58 [+5.27, +11.89] |
| Confirmation | Higher | Ordinary | 61 | 6 | +13.48 [+9.12, +17.84] |
| Confirmation | Deeper | Equal drills | 26 | 10 | +3.33 [+1.30, +5.35] |
| Confirmation | Deeper | Ordinary | 39 | 13 | +5.41 [+2.94, +7.87] |

**More goals with fewer first touches.** In confirmation against higher cover the match-practice player got the first touch 206 times and the drill player 220 times. They made powered strikes before another player's touch 154 and 144 times respectively. Against deeper cover the counts were 249 vs 265 first touches and 188 vs 187 powered strikes. A direct goal may follow another touch by that same player. Getting there first alone would have favored the other player.

Both side assignments showed the same direction of change. Against higher cover, the home comparison was 41 vs 26 for equal drills and the away comparison was 31 vs 11. Against deeper cover they were 24 vs 18 and 33 vs 23. The study cannot show that one defensive style works better. Each creates a different set of shots.

The 384 original match minutes had no hard audit errors. All showed warnings about bursts of contact. The audit also reported 68 concentrated-contact warnings, four restart waits and one repeated strike. We retained every case. The learned players were tested only in isolated continuations. The earlier [full-minute failure](individual.md) remains unresolved.

One worker pinned to a single CPU ran validation and confirmation in 180.9 seconds elapsed and 180.0 CPU seconds. The two JSON lines printed by `confirm`, including trailing newlines, had SHA-256 `2d7e3ab33a3b22025be352884e7f3438038e4dcb2f7ca0306308adbc48e55bae`. No new weights were fitted.

## Decision before testing

Change how far the opposing support players drop toward their own goal. Use the [same two depths](../stopping/last-seen/pairs.ts) as the existing pass study. A higher screen is 25% of the way from ball to goal. A deeper screen is 60%. The focal side stays at 42%. Both teams keep the ordinary 7 m support range. These fractions guide a defender's preferred position when covering. A runner still moves from a personal observation.

- Pin the simulator and saved-state helper to `34af4b4ad734cc0ef77ebcffe07941bd62c8b60f`. Use [the original winners](open-play.json), fit 425 at update 96 for both kinds of training. No adjustment, learning or selection.
- Use seeds 1450–1451 for development and 6046000–6046031 for validation. Each seed gives four ordinary minutes, two screen depths times two assignments of the focal side. Audit all four. Preserve failures and warnings.
- Reuse [the original shot sampler](transfer.ts). Take an eligible open-play shot request, leave 4.8 s before the next eligible request and require room for a full window. Then keep only the shots of the focal side. Save both support profiles with the checkpoint. The ordinary continuation must reproduce the recorded frames and events. The model receives its own belief and the chosen shot target. It never receives a support profile.
- Replace only that shooter's movement during the active plan. Compare match practice, equal extra drill practice and the ordinary controller on the same openings. Count direct goals, first contacts, strikes and both rescues and losses. The primary measure is direct goals per eligible shot. Compare within each depth. Different screens can produce different situations.
- Combine both side assignments for each seed when computing the paired 95% intervals. Include seeds with no openings. Require positive lower limits against both alternatives at both depths and no ordinary audit errors to open confirmation, 6046100–6046163. Apply the same rule in confirmation. Do not extend or select a model on a failed comparison. No new full-minute player study or release follows from these isolated shots.

## Reproduce

One low-priority Node worker. Run from the repository root. The final command below checks validation and can open confirmation only when validation passes. Use `validation` instead of `confirm` to stop after validation.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
export FINISHING_REV=34af4b4ad734cc0ef77ebcffe07941bd62c8b60f
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/screens.ts" development
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/screens.ts" confirm
```

The pre-study check reproduced the original 42, 383 and 399 match hashes and all 15 development opportunities across the main update. Explicit default settings gave the same frames, initial beliefs and saved states in game 1450. The two paired statistics on the 459 previously tested approaches were unchanged. The two depth variants produced 39 focal opportunities in eight development minutes. Only the reserved comparison is evidence about performance.
