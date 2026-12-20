# Movement practice with an opponent

**Keep the pressure-trained motor as the next research baseline.** In the fresh 1,536 duels it scored directly on 881 starts versus 538 for equal practice alone. The same movement network learned different approaches when its opponent could interrupt. Both groups had the same initial weights and the same number of attempts. No input singled out the defender's coordinates. The study cannot show that the player recognizes a defender's plan.

| Direct goals | Original forecast | Solo practice | Pressure practice |
| --- | ---: | ---: | ---: |
| Independent validation, 1,536 duels | 521 | 558 | 896 |
| Confirmation, 1,536 duels | 540 | 538 | 881 |
| Same confirmation starts without the defender | 1,405 | 1,520 | 1,479 |
| More central opponent, 768 | 271 | 309 | 441 |
| Faster incoming ball at 3.05–3.5 m/s, 768 | 65 | 86 | 227 |
| Wider starting angle and offset, 768 | 256 | 266 | 403 |

Of the 1,536 confirmation duels, the pressure player got to the ball first 1,184 times versus 987 for solo. It turned 419 solo failures into goals and lost 76 solo successes, a net +22.33 percentage points (paired 95% interval +19.72 to +24.94). Each training seed favored pressure, with 845, 873 and 881 goals versus 538, 514 and 487. The paired interval only covers variation across starts for the selected weights. The solo specialist still scored 41 more goals when no defender was present.

These drills start both players at rest. A real attacking run, a different target, and close touches can all expose weaknesses. The [transfer check](transfer.md) uses actual decisions from simulated matches.

## Reproduce

The [archive](movement.json) has all six selected actors and the validation results. Use the actor with the highest selection score in each group, keeping the first on ties. Those are pressure seed 422 at iteration 165 and solo seed 420 at iteration 90. The second command runs the separate confirmation. The third command retrains on one low-priority worker, using 1,244,160 practice attempts. The game code used by the drill was taken from `3f96a6d`.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
py=research/intelligence/.venv/bin/python
"$py" -B "$lab/movement.py" verify
"$py" -B "$lab/movement.py" confirm
"$py" -B "$lab/movement.py" train --file "$lab/movement-repeat.json"
```

**Question.** Can the same player learn to reach a rolling ball early, stay aligned and finish before a challenge? Does actually practicing under pressure help? The pressure study showed a rise in clean strikes without more first contacts. A small exploration on 576 development starts (4091999) suggested we can also change the approach by updating the output layer.

## Before training

Start with the same 004 speed actor, fixed learned forecast and 10 Hz commands from the pressure study. Keep all 16 hidden units, sensing, command limits, physical rules, 4.8 s horizon and goal criterion. Adjust the final neural weights only. No opponent coordinates enter these weights. The opponent can block the player's view, change the ball's motion and collide. The aim is to test one player's execution. It cannot decide to pass.

- Compare 3 training seeds per group, 420–422. One group practices alone. The other faces a live opponent from the 3v3 simulator. Both groups see the same initial ball and body states on each iteration. The practice goal is a goal following the attacker's contact before any opponent touches the ball. No points for touching, running quickly or a specific trajectory.
- Use mirrored parameter perturbations (augmented random search). For each iteration test eight pairs of nearby controllers on the same 72 starts. Perturbations persist for an entire attempt. Take a normalized step along the best four paired directions. Reduce perturbation size over 180 iterations. Train one low-priority job. Evaluate the initial model and every 15th iterate on the same 768 **pressured** validation cases (4082000) for both groups. Save the earliest highest direct goal count and select the highest validation score within each group, breaking ties by earlier seed.
- Sample equal numbers of wide, fast and faster starts from the pressure experiment. Speeds up to 3 m/s are now in practice. Each start draws its own direction and opponent location. Use a fresh 1,536-start balanced test (4082219). Compare pressure practice against equal solo practice and against the inherited model. Require both paired goal differences to have positive 95% lower limits and at least two positive seed comparisons against solo to attribute an improvement to pressure practice. Report the tradeoff on identical solo starts separately.
- Also test an opponent nearer the center, previously unseen 3.05–3.5 m/s balls, and starts with wider approaches (larger initial facing angles and lateral errors). Report absolute numbers, gains and losses. Opposition, movement constraints and ball contact stay identical across methods on each panel. Retain the simpler controller if the new evidence is weak. Do not deploy automatically.

**Independent confirmation.** Following the updated research handoff, call the 768 cases the selection set and the previously reserved 1,536 cases the independent validation set. The filenames use the original training labels. This clarification is made before those 1,536 outcomes are available. If the comparison meets its rule on validation, confirm it without further tuning using generation seed 4082220 and the same panel sizes and thresholds. Record that test separately. This uses one NumPy generator seed per multi-panel drill, independent of the indexed 2v1 pass timing data.
