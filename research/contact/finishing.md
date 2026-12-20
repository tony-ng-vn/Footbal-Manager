# Can a trained finisher still shoot if the boot has to move?

**Keep the current game unchanged.** Simply removing the extra collision speed left every controller scoreless. Giving the boot an actual swing restored shots. In the final trial the player trained in matches scored more often, but one start still produced 11 impulses in 100 ms.

## Same approaches, different physical execution

Each cell counts direct goals in 24 starts. These are 12 setups in both directions, with one attacker, a teammate and a defender choosing independently. The other 19 runners hold distant positions. The regulation pitch has **no goalkeeper**. No training, autonomous match or reserved seed was used.

| Physical execution | Ordinary decisions | Extra drill practice | Match practice | Most contacts in any start |
|---|---:|---:|---:|---:|
| Current motor and prepared collision speed | 12 | 2 | 10 | 26 |
| Use boot travel alone with the current path | 0 | 0 | 0 | 97 |
| Move the boot through the stroke | 12 | 2 | 14 | 25 |
| Also allow the run-up and readiness check | 12 | 2 | 17 | 21 |
| Also remember release during recovery | 12 | 2 | 17 | 21 |

The active players have the same physical limits within a row. Each uses its own observations. A model only acts on a current plan aimed at the goal, using the owner's goal-relative coordinates and decision gate. Both frozen actors were selected by the AI study before this experiment (fit 425, step 96 in each group). No weight selection used these results.

Count a direct goal before a stoppage only if the original attacker made all contacts leading to it. A second attempt by that attacker is allowed. Stop at 4.8 s from the start. The shorter 2.4 s window gave 8 → 10 for match practice and 10 → 12 for ordinary decisions on the first and last rows. Extending observation preserved the complete 2.4 s physical prefix. A goal can still arrive later. This small panel cannot rank controllers in a match.

## Cases worth replaying

- **Setup 4, attacking right, match practice.** Current boot travel 2.006 m/s, collision speed 12.000. Strike at 0.40007 s, defender touch at 0.41670 s. The defender saw the ball and was chasing a carrying position. The trial struck at 0.31549 s, with both speeds 9.126 m/s. The slower outgoing ball (12.547 vs 16.465 m/s) passed the defender and crossed at 1.2222 s.
- **Setup 2, same direction and actor.** The early trial touch was passive at 0.5484 s despite a shooting request. A separate strike at 2.1286 s scored at 2.5792 s. The current motor had already scored at 1.5458 s.
- **Setup 0, attacking right, ordinary decisions with travel alone.** One player made 97 contacts including five powered strikes, from 0.48091 to 4.675 s. Signed gap −1.227 to +0.032 mm. **Setup 5, attacking right, final trial with match practice.** Fourteen contacts, none powered, 11 within 100 ms. Gap −0.268 to +0.026 mm. Keep repeated contact visible.

At each of the ten direct goals with the current motor and match practice, screen the attacker's first strike with [the one-axis check](feasibility.md). Eight exceeded the trial travel budget, worst deficit 305.4 mm. Under the last trial 10 of 17 had a negative margin, including two below 1 nm in magnitude. Six exceeded 2 mm, worst deficit 3.54 mm. The check freezes heading and omits transverse motion. It cannot certify a supporting foot or joint motion.

In a separate check, replaying the three active players' exact commands with 22 runners preserved 144 of 144 ball paths and ordered contacts across the current and final motors over 2.4 s. All 42 differing event lists changed only the kickoff taker after a goal. With fresh decisions, 9 of 72 current and 5 of 72 trial paths changed. Additional players can affect observations.

## Reproduce the live decisions

Use Node 24 from the repository root. Export only the pinned sources into a temporary folder. The observer and stroke experiments remain outside the game. Seed 2 is a development drill. The complete study, including controls, repeats, the timing check and failed inspection attempts, used 113 CPU seconds on a single low-priority worker. The command below runs just the five main comparisons.

```bash
source cloud/env.sh
git fetch --no-tags origin integration/eleven research/player-motor-004
work=$(mktemp -d)
git archive 65caca74d037957ddc44fb9088b4686a7176ee1d src package.json | tar -x -C "$work"
git archive 0ba7c4b3c78ad80388c06981a599a5b3c1b35234 research/intelligence/finishing-004/{policy.ts,open-play.json} | tar -x -C "$work"
cp -R research/contact "$work/research/"
(
  cd "$work" || exit
  for motor in original travel follow run-line run-rearm; do
    nice -n 16 node --single-threaded research/contact/finishing.mjs "$motor" 22 > "$motor.jsonl" || exit
    jq -s 'group_by(.label) | map({player:.[0].label, starts:length, direct:map(select(.direct))|length, worst:map(.impacts|length)|max})' "$motor.jsonl"
  done
)
```

For a shorter check append `2 4` after the player count. Replace 22 with 3 to remove the distant players. Each line preserves ordered impulses, including ties, and hashes the event stream and ball trajectory. A positive gap is clearance in metres. Compare the effective boot's `travel` and `response` in m/s separately from ball exit velocity.

On this CPU the match actor and coordinate conversion took 0.071 ms median per batch of 22 stored views and 0.156 ms at the 95th percentile over 32 warmed batches of 70 repetitions. The drill actor took 0.062 and 0.077 ms. These estimates exclude sensing, tactics, physics and rendering. The next useful test is contact continuity under pressure with the same frozen commands before fitting another player.
