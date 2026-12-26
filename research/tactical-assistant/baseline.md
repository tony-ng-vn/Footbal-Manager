# Can a simple coach pick better instructions?

The [study plan](baseline-protocol.md) fixes the comparisons before looking at held-out replays. The two trees use the same observable state. The first chooses whether to accept the current support or line proposal. The second can instead move one of press, directness or width up or down by a fixed step. The underlying match and all player decisions use the pilot's engine revision.

## Decision

Keep Fireworks on hold. The wider menu sometimes improved play, but neither tree established a gain over its training-selected simple rule. In particular, the wide tree scored better than the narrow tree on both validation panels while losing to a simple pressing rule on the familiar panel. Comparing only the two trees would miss that distinction.

The original 64 training attempts yielded 21 decisions. Before fitting or inspecting validation outcomes, we extended the fixed seed ranges to 192 training attempts and 64 per validation panel. The [original fit](study1/initial-model.json) always held in the narrow menu and split on remaining time in the wider one. Its wide-minus-narrow gains were +0.169 in seven familiar and -0.130 in four changed openings. See the [original results](study1/initial-results.json). The larger study includes those openings.

The [expanded dataset](study1) has 320 distinct seeds. There were 52 eligible training, 23 familiar and 18 changed openings. We kept 227 misses. Each of 93 eligible openings has eight paired branches, 744 total. Only five training and four validation decisions involved the line. No reversals or later match situations were tested. Changing the opponent exchanges the abilities of two players. Different seeds also distinguish panels, so the difference between panels cannot be attributed to that exchange alone.

### What the model picked

Both [expanded trees](study1/all-model.json) rely on the age of the oldest of up to six recent defensive readings in our half. No reading counts as 30 seconds. The narrow tree holds through age 19 and otherwise accepts. The wide tree increases directness through age 10, increases pressing at 11 to 18 and adds width from 19 onward. This association could reflect which side had the ball recently. The pilot does not show a causal benefit from timing changes by this clock.

The training-selected narrow rule always holds. The wide rule increases press by 0.12 at a build-up proposal and holds at a defensive one. Our seven-minute experiment fixes the choice throughout. Increasing press here affects how players react when defending later.

### Paired changes on unseen openings

Positive differences favor the first policy. Intervals use 2,000 bootstrap resamples of entire seeds. Better, tied and worse refer to the five-minute proxy. Goal changes are sums of differences in actual goal differential.

| Comparison | Opponent | Mean | 95% interval | Better / tied / worse | Goal change |
| --- | --- | ---: | --- | --- | ---: |
| Narrow tree vs hold | Familiar | +0.023 | -0.053 to +0.099 | 6 / 15 / 2 | +1 |
| Narrow tree vs hold | Changed | +0.003 | -0.198 to +0.183 | 3 / 12 / 3 | +1 |
| Wide tree vs pressing rule | Familiar | -0.059 | -0.224 to +0.095 | 8 / 8 / 7 | -2 |
| Wide tree vs pressing rule | Changed | +0.021 | -0.127 to +0.157 | 5 / 6 / 7 | 0 |
| Wide vs narrow tree | Familiar | +0.100 | -0.100 to +0.289 | 16 / 0 / 7 | +1 |
| Wide vs narrow tree | Changed | +0.034 | -0.109 to +0.197 | 9 / 0 / 9 | 0 |

The [complete results](study1/all-results.json) include simple controls, normal intervals, the separate continuation and per-seed decisions. The wide tree gained 0.151 over the narrow tree in training. Its continuation gain against the narrow tree was +0.173 on familiar openings and -0.217 on changed ones. Picking the best action after seeing the future would raise the ceiling from 0.075 to 0.550 on familiar openings and 0.192 to 0.623 on changed openings. That gap is not a prediction.

Two familiar openings show why width needs better evidence. On 1160010011, choosing width over pressing gave us two controlled visits to their box and a goal instead of no visits or goals. On 1160010053, choosing width let the opponent enter our box six times and shoot twice. Pressing conceded one entry and no shots. Neither branch conceded a goal there.

A next local study could test whether observed short passing options and recent controlled exits help predict these different outcomes on fresh seeds. Keep the same simple pressing reference. Do not spend the final holdout on tuning.

## How to read the data

Each compressed JSONL file holds one row per attempted opening. The state is shared by all actions. The seed, split and prefix hash are separate audit fields. A missing row records that the coach did not propose a change before the deadline. For an eligible opening, outcomes follow the action order saved in the model. Within one action the four windows cover seconds 0-60, 0-180, 0-300 and 300-420 relative to the proposal. Counts are pairs in the order of our team and the opponent. All branches replay from kickoff and must agree on the pre-decision state and prefix hash.

The state includes the clock, score difference, current and starting instructions, possession estimate, ball progress in our direction, pressure, threats behind us and the last six eligible readings per phase within 30 seconds. For an empty phase the oldest age is null and the tree encodes it as 30 seconds. The allowed pair describes the shipped coach's offer. The extra six alternatives belong solely to the wide experiment. Neither learner sees a seed, team name, opponent label, private intent or simulated outcome when choosing. Every opportunity is the first one in a match. As a result the fifth agreeing observation cannot have arrived yet, making the five-reading check equivalent to holding on these examples.

The training score is mean live territorial progress plus net shots per minute and half the net controlled box entries per minute. For example, one additional shot in five minutes adds 0.2 to the score. This is an exploratory measure of attacking play. Goals are reported separately. A single action stays in effect for seven minutes with the opposing coach free to react. No full-game or multi-decision claim follows.

A leaf picks the highest mean score among its permitted actions. Each split must improve total score across its two children and leave at least ten openings on each side. The [tree implementation](policy.ts) stops after two splits along a path. This is a small policy trained directly on outcomes. It gives more weight to avoiding a costly mistake than to resolving a near tie. A hindsight ceiling picks the best outcome after play and is unavailable to a real coach.

## Repeat the local comparison

Use Node 26.15.0 at the repository root. The study has no external dependencies. Run all commands from the same shell. Use a fresh temporary directory each time. The permission flags keep Node network access disabled. Training reads only train records. Evaluation rechecks the training fit against the frozen artifact before reading either validation group. The seed lists, all arms and window lengths are checked before scoring.

```sh
lab=research/tactical-assistant
scope=all
run=$(mktemp -d)
python3 tools/compute.py --status
~/.local/bin/agent-process run --name tactical-fit --ttl 1500 -- \
  python3 tools/compute.py --short --wait 1200 -- \
  node --permission --allow-fs-read=. "$lab/baseline.ts" train "$lab/study1" "$scope" > "$run/model.json" &&
  cmp "$lab/study1/$scope-model.json" "$run/model.json"
node --permission --allow-fs-read=. --allow-fs-read="$run" \
  "$lab/baseline.ts" evaluate "$lab/study1" "$scope" "$run/model.json" > "$run/results.json" &&
  cmp "$lab/study1/$scope-results.json" "$run/results.json"
```

Set scope=initial for the first comparison with no coverage extension. Set scope=all for the larger one, which includes the original openings. The two studies overlap.

To regenerate physical outcomes on the pinned engine instead, run each split as a separate scheduled job. Node uses up to six local threads. Pass a smaller positive number to reduce the CPU budget. Keep every branch of the same seed together. Output order depends on worker completion. The reader sorts by seed.

```sh
for split in train familiar changed
do
  for part in initial extra
  do
    suffix=""
    if [ "$part" = extra ]; then suffix="-extra"; fi
    ~/.local/bin/agent-process run --name "tactical-$split-$part" --ttl 4800 -- \
      python3 tools/compute.py --wait 3200 -- nice -n 8 \
      node --permission --allow-fs-read=. --allow-worker "$lab/collect.ts" "$split" 6 "$part" \
      > "$run/$split$suffix.jsonl" || break 2
  done
done
```

For the regenerated data, pass "$run" as the data folder and add --allow-fs-read="$run" to both Node invocations. Do not add these validation seeds to a new test after changing the model. Leave the final match panel closed.
