# RL protocol

These rules keep eight experiments comparable and their published numbers defensible.
They extend [AGENTS.md](../../AGENTS.md) and the [research handoff](../../docs/HANDOFF.md#research-handoff).

## What a learned player may use

- **Private information only.** A hook reads the `Belief` it is handed and the player's own body state. Never read world state, another player's memory, the match seed, the future or an outcome label.
- **The same body.** Learned and hand-written players share the sensor, the motor, the contact solver and the referee. A module returns the same requests the hand-written brain returns. It cannot move a player, place the ball or add an effect.
- **Rewards come afterwards.** A reward function runs on recorded physical events once the match is over. A centralized critic may read training-only `state`. Nothing from it reaches a player.
- **One mechanism.** If a behaviour already follows from physics, do not reward or penalize it a second time. Prefer a correction to an existing choice over a parallel rule.
- **Offline.** Nothing under `src/` imports research code. A new `src/` parameter must be optional, general and leave default play byte-identical. Prove it with the hashes from `tools/play-match.ts`, the 3v3 identity check in `research/rl/core/core.test.ts` and `npm test`.

## Seeds

[The shared seed registry](core/seeds.json) records inclusive ranges. Experiments 09 and 10
use reservations inside 07 and 06 respectively. Check reservations before allocating new
openings. Paired and ladder reports list matching studies without blocking intentional replays.
The ordered list in `seeds.ordered` is authoritative. The first and last fields are bounds.

Seeds are unsigned 32-bit openings. Experiment `k` (1 to 8) owns `k × 100,000,000` plus these offsets. Use `seeds()` from [core/seeds.ts](core/seeds.ts) or [train/bridge.py](train/bridge.py).

| Split | Offset | Use |
| --- | --- | --- |
| train | 0 to 49,999,999 | Rollouts and fitness. Fresh seeds each generation, shared by all candidates in it. |
| selection | 50,000,000 to 59,999,999 | Choose checkpoints and hyperparameters. Ladders. |
| validation | 60,000,000 to 69,999,999 | Check the chosen policy before the final. May be inspected and reused after changes. |
| final | 70,000,000 to 79,999,999 | Score once, after freezing. Never look, then tune. A changed policy needs unused final seeds. |
| demo | 80,000,000 to 89,999,999 | Clips. Inspect freely. Never quote statistics from them. |

`00-smoke` owns 900,000,000 to 999,999,999. The shared showcase and grand ladder own 1,000,000,000 to 1,099,999,999.
These blocks avoid every range listed in the handoff and the earlier study READMEs.
Record the exact ranges you used in your report.

## The comparison ladder

1. **Register.** Before any final score, commit the `Expectation` section of your report: hypothesis, primary metric, baseline, opponents, seed ranges, budget and the rule for calling a win.
2. **Train** on train seeds against familiar opponents only.
3. **Select** checkpoints on selection seeds. Freeze the choice and commit the weights.
4. **Validate** against the held-out panel on validation seeds. If it fails, iterate and log why.
5. **Final, once.** Score the frozen policy on final seeds against the held-out panel, paired with the baseline on the same openings and from both sides. Report whatever comes out.
6. **Transfer.** Check the frozen policy where it was not trained: whole 3v3 minutes for a drill result, 11v11 openings for a 3v3 result, and an unfamiliar opponent in both.

Count gains and losses separately. A net gain made of many reversals is fragile.
Earlier studies here often won against the familiar opponent and lost against an unfamiliar one, so the held-out panel is the result that matters.
The default held-out panel is in [core/plans.ts](core/plans.ts): compact, stretched, intermediate, unfamiliar and ball-tracking teams in 3v3, and the low-block plan in 11v11. Do not train against it.

A **win** needs the normal and the bootstrap 95% interval of the paired difference to clear zero on the registered metric, clustered by opening.
Anything else is a null or a loss and is reported as such, with the same care.

## Exploit audit

A higher score can come from contact physics instead of football.
Every result carries `flags` per team: contact bursts, repeat strikes, concentrated contacts and the furthest a runner left the pitch.
For 3v3 minutes, `--audit` also runs the shared [replay audit](../small-match/evaluation/README.md).

- Compare flags between candidate and baseline on the same games. The baseline is not clean, so judge the difference.
- Watch at least three gained and three lost openings before believing a number.
- If a gain comes with more red flags, report it as an exploit and fix the cause or constrain the policy.

## Promotion

A result stays in `research/` unless it passes the roadmap rule: a held-out comparison and a match transfer check.
To propose a gameplay change, put it in a separate, clearly labelled commit on your branch with the final and transfer evidence, unchanged or lower exploit flags, `npm test` green and the affected owner named from the [handoff table](../../docs/HANDOFF.md#who-changes-what).
Never select behaviour by team, manager or player name.

## Compute

- Use the workers you were assigned through `RL_WORKERS`. The default is 2. Workers already run under `nice -n 10`.
- Keep torch on one thread. `train/ppo.py` sets this.
- Make long runs resumable and run them in chunks. `evolve` and the cached `paired` and `ladder` commands already resume.
- Stop every process you started before you finish. Leave other sessions' processes alone.
- Keep rollouts, caches and videos under ignored `artifacts/`. Commit specs, weights, small JSON results and reports.
- Report games, simulated minutes, decisions and CPU hours in `results.json`.

## Journal

After every iteration, append one entry to the `Improvements` section of your report: what you expected, what you observed, what you changed and why, with the command and commit.
Write the entry before starting the next run.
A documented null result is a valid outcome. An undocumented win is not.
