# Does changing one player's shot execution help over a full minute?

An isolated shot can look successful while a change in the following play hurts the team. This test keeps the unmodified team logic and changes one player's movement only when that player has already chosen to shoot in open play. Nothing is added to the game build.

## Decision

**Confirmation failed the physical audit. Keep the actor offline.** One altered trajectory crossed the existing runner limit. The study retained the opening, the two offending ticks and the original threshold. The score difference is descriptive only. The isolated [shot results](open-play.md) use a different test.

| Opening set | Build | Changed team minutes | Activated | Better / worse margin | Ordinary goals for / against | With player | Mean margin change and paired 95% interval |
| --- | --- | ---: | ---: | --- | --- | --- | --- |
| Validation | `5eaa8dd` | 384 | 258 | 98 / 57 | 201 / 201 | 257 / 208 | +0.128 [+0.043, +0.212] |
| Same validation, historical engine | `bc7beb2` | 384 | 251 | 96 / 55 | 196 / 196 | 257 / 191 | +0.172 [+0.096, +0.247] |
| Confirmation, failed audit | `5eaa8dd` | 1,152 | 806 | 289 / 175 | 541 / 541 | 743 / 574 | +0.147 [+0.099, +0.194] |

The 192 validation seeds passed both audits. In confirmation, the selected players were credited with 386 last touches on goals vs 178, 1,170 shot contacts vs 956, and their teams conceded 33 more goals. Team pass attempts changed from 6,321 to 6,262, direct completions from 1,415 to 1,409 and turnovers from 4,460 to 4,263. The simulator flagged rapid contact on 575 of 576 ordinary replays and 1,151 of 1,152 changed replays. It also warned about concentrated touches (97 and 188), restart waits (11 and 19), stalls (one each) and a repeat strike (one in ordinary play). These warnings did not remove games.

The three rows took 89.2, 86.0 and 265.0 seconds elapsed respectively. CPU use including the Node runtime was 102.8, 99.3 and 296.6 seconds. Each used one low-priority worker and the same frozen actor, seed 425 at step 96.

## Runner over the line

At seed 6043781 the unchanged replay and the home-only intervention were identical. With the away number 9 substitution, the last learned request was tick 886 (44.30 s). The player who ran out was the unmodified away number 8.

| Time in seconds | Physical evidence |
| ---: | --- |
| 49.987 | Ball exited the pitch for a kick-in. |
| 50.000 | Away 8 was inside the pitch at y = −10.548 m with outward velocity 2.615 m/s. The cover target was y = −7.22 m, inside the line at −11 m. |
| 50.117–50.583 | Home 8 was the only other body in collision range on the 51 physics steps that changed away 8's sideways velocity relative to an isolated step. |
| 50.950 and 51.000 | Away 8 exceeded the 1.50 m audit limit by 9.39 mm and 5.84 mm respectively. |

For diagnosis, copy away 8 and its gait at 50.000 s. Reapply the recorded intents to that runner alone through 51.500 s with the same motor. Peak excursion outside the pitch was 0.239 m in isolation and 1.509 m with the other players. This comparison keeps steering fixed and removes body interactions. It does not establish what a player would choose in a different match. The instrumented full replay matched the uninstrumented one on both `5eaa8dd` and `283bcd7` (SHA-256 of JSON replay `9c491f23e2ab9630893ab977fb5c617abb751bc612ee34d2810485b03348b0e3`).

## Reproduce the audit

The failing run at `24671504fe6e69a455b95dd3fb6648818f5a242a` returned exit status 1. A single opening reproduces the physical error. New diagnostics add the team, player number, first and last affected ticks, and the peak runner excursion. The audit and exit code are unchanged.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
export FINISHING_REV=5eaa8dd248a6cc3ec783e3d6083de517d840c8ab
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/individual.ts" \
  --file "$lab/open-play.json" --group match --first 6043781 --count 1
```

Use `--first 6043000 --count 192` for validation. For the historical comparison set `FINISHING_REV=bc7beb2fc53098e61c88e6c79121f3aac3354773` on that command. To reproduce the original failing confirmation use the first build with `--first 6043300 --count 576`. Keep the archived study intact when checking a future engine. Only a separately reviewed engine change can address the shared physical cause.

## Plan

- Select the match-practice winner from the [open-play study](open-play.md) before this check. Keep its weights, interval and tactical aim fixed. Development uses 1450–1473 only. Require the isolated match-practice model to pass its own validation before using the new openings.
- Play the full 60 seconds three times per opening with the same initial state. The baseline is the unmodified game. In the second run, enable the candidate for one home player. In the third, enable the same player number on the away side instead. Cycle 7, 8, 9 by opening so all three numbers and both kickoff sides are represented equally. Include sessions where the selected player never shoots.
- Check the same first opportunity before intervention. Compare the scores and touches generated by the existing simulator, including restarts and consequences long after the shot. Run the existing match audit on every replay. Check a deterministic repeat on the first and last seed of each range. Keep failures and warnings visible.
- Primary outcome is the change in goal difference for the focal player's team per minute. Use one paired difference per original seed, averaging both sides within that seed. The two unchanged team margins cancel only after the side swap. Also report team goals scored and conceded, goals credited to the player, passes, direct receptions, turnovers and shot attempts. A last touch on a goal is an attribution in this simulator, not an official scorer decision.
- Use 6043000–6043191 for independent validation, then 6043300–6043875 only on a positive mean margin without audit failures. Require a positive lower limit on the paired 95% interval in confirmation before claiming a team benefit. Describe variation across match seeds separately from variation in training.
- The primary comparison runs on the then-current recorded game build. Use a paired historical comparison on the same validation seeds with `bc7beb2` to check sensitivity to engine changes. Report builds separately. Do not select weights on these results. No release to gameplay follows automatically.

One low-priority Node worker. No external data, model service or assets.

## Reproduce the development check

Use the finished 1v1 actor from the smaller study to check deterministic replay and the audit before the 3v3 weights are available. These are pipeline checks. The main comparison must use the separately selected match actor. Each seed contains one baseline minute and two changed minutes. The warning counts use these different denominators. An audit warning retains the match. An audit error returns a failing exit status.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/individual.ts" \
  --file "$lab/movement.json" --group pressure --first 1450 --count 2
```
