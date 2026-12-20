# Can the passer use one more look?

The three options all start at the first request to swing for a pass in open play. No restart or spent swing is eligible. The match must have at least three seconds left. Measure every eligible decision, including ones that never produce a strike. Use no subsequent event to decide eligibility.

- **Go** starts the normal swing.
- **Delay** keeps the approach but removes power for this observation. Normal checks on the existing plan still apply.
- **Reconsider** makes the same physical request as delay and drops the plan. At the next observation the player can choose again.

Run from kickoff, including perception, memory, the motor and ball. Reuse only pure support calculations strictly before the intervention. Check that each fork reaches the same observed and physical moment. After that one choice all six players follow the original controller. No possession, safe time or next decision is guaranteed. The 50 ms interval comes from the existing observation rate. It is not a label for how long a person ought to wait.

Count one direct reception if the first strike within one second is a pass from that player, followed by a direct reception under the [existing definition](../evaluation/protocol.md). Close the opportunity on another player's control, a stoppage or a different first strike. Give both alternatives at most three seconds from the decision. Report wins and losses relative to going immediately, including opportunities where the opening player never manages a pass. Multiple requests can relate to one passage. Group uncertainty by starting match.

## First study

We used seeds 61–72 to check feasibility. In 273 decisions, going immediately yielded 26 direct receptions. Delaying yielded 19. Reconsidering yielded 18, including four rescues and twelve losses versus going immediately. These games are excluded from fitting and selection.

Practice on 80–511, in rounds of 16 new matches, interleaving 80–223 and 224–367 before 368–511. Continue updating the same weights with the experience accumulated so far. Inputs are the player's own view and proposed pass. Compare a small network with and without information about the other players, and a linear model. Train on pairs of actions with different reception outcomes. Matching successes and matching failures cannot tell us which decision was better.

Validate on 1001–1096. Keep the checkpoint with the most direct receptions, breaking ties in favor of earlier rounds and then the full model, body-only model and linear model in that order. Compare against all three fixed choices. The test is seeds 1201–1392 after freezing. The primary measure is extra direct receptions over going immediately, with a paired interval across match seeds. Report the pressure subset using the original player's positive pressure estimate and a body-only comparison. Test repeated choices in whole matches separately, swapping sides. Count actual open-play direct receptions, attempts, turnovers, shots, score, live time and audit failures. A gain in the isolated decision test alone cannot justify changing the game.

No game imports this study. Keep the previous 3v3 confirmation sets separate.

## Eligibility correction before validation

A cancelled swing can still carry power. A new choice should never take credit for that previous motion. Checking the original pilot identified 13 such requests. We now require zero residual boot swing at the start for all three alternatives, using only the player's own leg. We also exclude control events recorded exactly at the observation boundary from future outcomes. The control belongs to the preceding physics step. An immediate new strike at the same timestamp still counts.

On the resulting 260 eligible pilot requests, Go, Delay and Reconsider yielded 25, 18 and 17 direct receptions. The four rescues and twelve losses did not change. We discarded exploratory weights and restarted training with these corrections. No validation or test result informed them. The live controller may defer again at the next opportunity. The paired test intervenes once and the full-game test allows repeated decisions.

## Reproduce a round

Use Node 24 and the existing [CPU PyTorch installation](../../intelligence/requirements.txt). The sampler accepts the first seed, number of matches and alternatives. Each process writes one record per complete match. Use a fresh directory for a new study.

```bash
source cloud/env.sh
lab=research/small-match/release
py=research/intelligence/.venv/bin/python
out=artifacts/release-practice
mkdir -p "$out"
node "$lab/sample.ts" 80 8 go delay reconsider > "$out/train-80.jsonl"
node "$lab/sample.ts" 224 8 go delay reconsider > "$out/train-224.jsonl"
"$py" -B "$lab/train.py" train "$out"
```

The weights, optimizer and progress stay in the output folder. Append the next disjoint openings and run the train command again to continue. Each round uses eight AdamW updates on accumulated examples. The loss for one pair is `softplus(score_loser - score_winner)`. A mismatch means that only one of the two actions produced a direct reception. A network with 16 hidden units sees the passer's body, plan and observations of nearby movement. The smaller input comparison retains the proposed plan but removes explicit teammate and opponent inputs. A linear model uses the full set.

To finish that study, collect seeds 88–223, 232–367 and 368–511 as separate `train-*.jsonl` files. Collect 1001–1096 as `validation.jsonl` with the same alternatives. Run `train` to finish the 27 rounds, then `select` in place of `train`. The default Match Lab never loads the candidate weights.

## Faster sampling and the whole-game comparison

The reference sampler at `f01117a` advances every physical step from kickoff, reusing only the unchanged support decisions before the fork. The faster sampler locates the same opportunities and replays the match once to capture the world, each player's memory, leg preparation and previous intent before each relevant tick. Each alternative starts with its own copy. No outcome is supplied to a player.

The first 12 openings took 30.90 versus 10.89 seconds of CPU time for the two samplers on Node 24.22.3, alternating the order by opening after a warm-up. All 260 opportunities and 780 outcomes were identical. We also checked the first and last trials on those openings with all three choices. Every event, 4,392 continuation frames and 26,352 player observations matched.

Use `train --rounds 27` with a fresh practice directory to generate and fit all 27 rounds. This bounded loop reuses completed rounds and saves each update. It never touches validation or test matches. With `--rounds` omitted, only complete rounds already on disk are used.

For the whole-match comparison, use both teams with the original rules, both with the selected weights, and the two mixed lineups on every test opening. For mixed games count each team's results once per side against the other controller. Test the trained network at every eligible opportunity, including consecutive opportunities. Group all differences by original opening. For a total difference D over N decisions, the per-decision estimate is D/N. Estimate its standard error from per-opening residuals `difference − (D/N) × opportunities` using the square root of their summed squares times the usual group correction `groups/(groups−1)`, divided by N. Report approximate 95% intervals as the estimate ± 1.96 standard errors. These intervals describe variation between starts for the frozen models.

As an exploratory check after selection, remove only the estimated rival velocities from the full model input. Compare decisions and receptions against the original full network. This keeps the planned kick, remembered positions, teammates and future simulation unchanged. It can test reliance on those velocity inputs without proving how a player reasons.
