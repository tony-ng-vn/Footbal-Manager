# Receiving a moving ball

The question was whether a small turn could help a player keep a ground ball. A second player should be able to use exactly the same adjustment to intercept it.

## Three comparisons

1. **Choosing another teammate** on the [portable runtime](https://github.com/tony-ng-vn/Footbal-Manager/commit/2084252). We tried estimating how much time a receiver had before a challenge, including time for the passer to turn. In 40 paired development minutes (421–460), first contacts by the intended player rose from 98 to 151. Direct control by that player went from 43 to 58. The change was uncertain across starts, and teams took 1.1 fewer shots per minute. This variant stays out.
2. **Stepping back** at [3c03a44](https://github.com/tony-ng-vn/Footbal-Manager/commit/3c03a44). We tried braking across the lane and giving ground to an incoming ball. In 120 games (201–240, both sides against the unchanged controller and a reference game), the new side settled more of the contacts it made. It also missed chances to intercept. Direct open-play controls were 62 versus 65 across equal team-minutes. This variant stays out.
3. **Adjusting the angle at the end of the same run.** A ball that passes ten centimetres to one side of a player's body can glance off a boot pointed straight ahead. Keep running to the original target. Estimate the sideways miss from the last observed trajectory and the player's own sideways motion. Turn so the centre of the boot meets that path. Keep the usual turn rate, stance, ball forces, vision and zero powered swing when receiving. The turn can be late or wrong.

## Did the turn help?

Using the [restart controller](https://github.com/tony-ng-vn/Footbal-Manager/commit/01cd4ed) as the reference, we explored seven variations on starts 1–24. We chose the late turn for the balance of direct passes, further transfers, shots and moving time. The comparison below used **96 different openings** (301–396). Each was played four times with the same motor and geometry. No player gets a pass result or the opponent's hidden state.

| Outcome | Original vs original | New vs new | Original in mixed games | New in mixed games |
| --- | ---: | ---: | ---: | ---: |
| Direct open-play controls / attempts | 139 / 812 | 220 / 1,010 | 138 / 891 | 236 / 898 |
| Teammate takes over settled control | 262 | 382 | 217 | 445 |
| Shots | 409 | 481 | 396 | 507 |
| Goals | 84 | 95 | 78 | 108 |

Each column covers 192 team-minutes. In mixed games we swapped sides on every opening and counted only the named controller's actions. The two mixed columns describe the same 192 matches. A transfer here is consecutive settled controls by different teammates without a stoppage or opponent control. This includes recoveries. A direct open-play control is stricter and excludes restarts, as defined in the [audit](../evaluation/protocol.md).

In same-controller games the gain was 0.84 direct controls per minute (approximate paired 95% interval +0.45 to +1.24). In mixed games it was 1.02 per pair of swapped games (+0.66 to +1.38). We grouped by starting seed and used mean difference ± 1.96 standard errors. All 384 minutes passed the audit. This characterizes one controller change in a short, keeperless game. It says nothing about human-level ability or learning.

**Cost.** In the same-controller games, the ball moved faster than 1 m/s for 34.9 seconds before and 31.0 seconds after. We used consecutive live frames and skipped placements. Time with a player in settled control increased by only 0.92 seconds per minute. The slowest passage on 319 included a player trying to kick with a spent swing. Check this separately before calling the slowdown useful.

**Watch seed 42.** The opening pass now leads to an interception by Cobalt #8 at 5.08 seconds. He controls it at 5.28 and strikes at 5.35. #9 touches it at 6.31 and controls it at 6.52. Check out the physical contacts and each player's view independently. This example illustrates play at this version only.
