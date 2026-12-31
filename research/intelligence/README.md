# Experiment 001 · Can a footballer learn when to pass?

**Yes, within one defensive pattern.** A 146-parameter network learned when to start a pass immediately and when to delay the run-up by 0.35 seconds. On 1,200 new starts it gained 72 receptions over always going now. The advantage survived longer passes. When the defender could react straight away, the same model lost 101 receptions compared with going now.

[Protocol and splits](protocol.md) · [Prior research](references.md) · [Benchmark](results/benchmark.json) · [All evaluation counts](results/evaluation.json)

## Watch two decisions

Open Match Lab with `npm run dev`, then choose **Pass timing → Example**. Switch between **Rule**, **Untrained**, **Early** (epoch 1) and **Best** (epoch 55). Each restarts the same scene. Use **Inspect** for the initial sighting, current intent, touches and a different seed. In development, `window.__MATCH__.getPossession()` includes the initial observation, both choices, estimates, selection, current frame and eventual control. Scores are predictions. They do not explain the network's reasoning.

| Validation seed | Immediate approach | Learned decision |
|---|---|---|
| 12690 | #8 kicks at 0.26 s. #3 intercepts at 0.51 s. | Wait. #8 kicks at 0.61 s and #7 touches at 1.68 s, then controls. |
| 12387 | #8 kicks at 0.34 s. #7 touches at 1.36 s and controls. | Wait. #3 touches at 0.87 s and takes control. The model favored waiting 72.8% to 67.2%. |

These examples were selected to show opposite outcomes. The untrained model also waits in both. Learning is measured across starts.

## What changed

**Reproduction.** On the original 2v1 at a978afa, seeds 1–100 gave 1, 61 and 91 receptions at defender Y of 5, 7 and 8 m. Starting the count at 0 instead gave 2, 61 and 91. All 100 matched triplets in each run had identical first touches. The existing passer aimed at the teammate irrespective of cover.

**Development.** Waiting rarely helped against an immediately responsive defender. The initial exploratory pilot found zero rescues. With the final [generator](../../src/pass-scenarios.ts), seeds 501–800 give **one** wait-only success versus 80 immediate-only successes with immediate reactions. Giving the defender a prior run to continue for 0.60 s changes those counts to 21 and 50, with 212 successes either way and 17 failures either way. This fixed commitment is an experimental assumption and a potential shortcut. Both actions face the same defender. We kept the original response as a stress test.

**Mechanism.** The [shared simulator](../../src/possession.ts) advances everyone while #8 waits. Movement constraints, swing, ball physics, contact and six-second limit are identical. Success requires #8 to pass first and #7 to gain sustained control, including recovery after a deflection. No points for waiting or mere contact. A single hold can expire only once. The passer cannot watch again and reconsider. The receiver starts still. There is no choice of target, force or dribble yet.

**Why supervised learning?** Replaying each start twice gives two actual outcomes. Both choices can work, and both can fail. Two independent scores therefore make more sense than a single forced choice label. Each training step predicts both outcomes, measures error with binary cross-entropy (a confident wrong prediction costs more), and backpropagates that error to adjust the weights with Adam. At play time [TypeScript](../../src/pass-model.ts) picks the higher estimate, going now on ties. No simulator lookahead, teacher, pretraining or external inference. Evolution and reinforcement learning would spend additional trials discovering information we already have for both actions. Revisit them when there are many interacting decisions and exhaustive replay is impractical.

## Training journal

The [collector](experiment.ts) writes batches of paired outcomes from the game to disk. The [CPU trainer](train.py) reads only six current inputs and two training targets. Inputs are pass length, run-up distance and defender position and velocity along and across the pass line. These are exact observations. No seed, commitment clock or future state reaches the policy. Reflection is valid here because the effective boot has no preferred side.

Training used 4,000 starts plus their mirrors (16,000 simulated actions), with 800 separate validation starts plus mirrors. Mirrors share a split and do not double the independent sample size. Each fit started from scratch with 6 inputs, 16 tanh units and 2 outputs, one CPU thread, batches of 128, learning rate 0.01 and 60 epochs. We chose the epoch and seed by validation reception, breaking ties with lower loss. Each row links to all three training runs, including initialization, epoch 1, best and last.

| Hypothesis | Validation reception, seeds 17 / 41 / 73 | Selected seed, epoch | Three fits |
|---|---|---|---|
| [Position alone](results/position.json) can identify risky geometry. Velocity inputs zeroed. | 88.81 / 88.88 / 88.88% | 73, 31 | 5.15 s |
| [Seeing motion](results/motion.json) should help with crossings. | 91.00 / 90.81 / 91.13% | 73, 59 | 5.23 s |
| [Reflecting both lateral inputs](results/symmetric.json) should remove inconsistent left/right choices. | 92.00 / 91.75 / 92.00% | 17, 55 | 5.95 s |

Validation before fitting gave 86.50% for immediate, 78.38% for waiting, 82.13% for random and 88.88% for geometry. Position alone tied geometry. Motion helped but changed choices on 25 of 800 mirrored pairs. We documented one further trial before final evaluation. Reflection reduced this to zero. Seed 17 initially always waited, then always went immediately at epoch 1. By epoch 55 it waited on 43.25% of validation starts. Its loss fell further by epoch 60 while reception declined to 91.38%. Better probability estimates on average can still rank two close actions incorrectly.

## Frozen evaluation

Each column contains 1,200 unseen starts and their mirrors, without outcome filtering. Standard passes span 10–16 m. Longer passes span 16–18 m at larger world angles. The inputs already remove global rotation, so distance is the meaningful extrapolation here. The last group uses standard distances and allows the defender to react immediately. No refitting followed these results.

| Reception rate | New starts | Longer | Immediate reaction |
|---|---:|---:|---:|
| Immediate rule | 86.25% | 89.08% | **40.83%** |
| Always wait | 77.42% | 77.50% | 15.25% |
| Seeded random | 82.54% | 84.29% | 28.88% |
| Geometry | 87.17% | 89.67% | 34.00% |
| Untrained | 77.42% | 77.50% | 15.25% |
| Epoch 1 | 86.25% | 89.08% | 40.83% |
| Position only | 89.00% | 90.96% | 32.67% |
| Motion | 91.29% | 92.63% | 28.79% |
| **Selected model** | **92.25%** | **93.25%** | 32.42% |
| Gain vs immediate, percentage points (approx. 95% interval) | +6.00 [4.49, 7.51] | +4.17 [2.82, 5.51] | −8.42 [−10.04, −6.79] |

Geometry estimates a crossing at constant defender velocity and 10 m/s ball speed, then chooses greater lateral clearance. Intervals use differences on paired starts after averaging mirrors. They describe scenario sampling uncertainty for fixed weights. The three symmetric fits ranged from 91.67–92.25% on fresh standard starts and all lost to immediate play against reactive defenders.

| Selected policy | Waited | Clean reception | Defender control | Loose | Team retained | Right choice when timing mattered |
|---|---:|---:|---:|---:|---:|---:|
| New starts | 43.75% | 87.58% | 3.00% | 4.42% | 92.58% | 272/294 |
| Longer | 42.00% | 86.75% | 3.67% | 2.50% | 93.83% | 278/317 |
| Immediate reaction | 41.67% | 28.33% | 60.08% | 6.17% | 33.75% | 213/321 |

Clean means no defender touch. Retention also counts the passer recovering. Loose means nobody met the control criterion. On new starts the immediate rule had 78.75% clean receptions and 5.75% defender control. Only 294 of 1,200 starts let timing change the outcome. Even perfect hindsight caps this action set at 94.08%. With a reactive defender only 7 of 1,200 starts favored waiting exclusively. In that group perfect timing could reach just 41.42%.

## Does the behavior hold up?

- **Speed.** In a post-training [validation probe](audit.ts), we held each scene fixed and changed only the magnitude of the defender's cross-lane velocity from 2.5 to 4.5 m/s. Decisions changed on 663/800 pairs. In just 13 pairs the uniquely successful choice reversed. The network got both speeds right on 11 of those. This small diagnostic shows sensitivity, with limited evidence for when the change is useful.
- **Contact.** Waiting rescued 50 validation receptions and cost 6. Ten rescues included a clean pass within 32 cm of the defender's centre (try 12545). One effective boot can miss plausible body contacts. As a sensitivity check, excluding defender touches and such close passes still gave 608/800 versus 559/800 immediate. Distances use linear interpolation between 20 Hz frames. This proxy cannot establish a missed collision.
- **Next experiment.** Vary how long defenders continue their runs, keep commitment hidden, and compare one snapshot against two sightings 100 ms apart with equal decision deadlines. Can observed braking reduce costly delays? Use new holdouts. If the best achievable result stays near immediate play, try an additional physical action such as changing pass direction. A larger model cannot make either existing action succeed when both fail.

## Cost and reproduction

Additional spend **$0**. Node 24.22.3 generated 19,200 training and validation trials in 6.37 s (about 3,000/s, 125 MiB peak). Nine CPU fits took 16.33 s inside the training scripts, excluding imports and installation, with peak process memory of 313 MiB. Final simulation took 5.06 s for 14,400 trials. A warmed Node loop averaged 1.15 µs per choice over 50,000 precomputed observations, including reflection and scoring, excluding sensing, simulation and rendering. These timings are machine-specific. Batching across a file avoids a Python call per tick. No GPU or multiprocessing was needed.

From the repository root in the prepared cloud, use Node 24, Python 3.12 and uv. Initial CPU PyTorch installation requires internet or cached wheels. The game and the audit work without Python. All generated datasets and resumable training files stay under ignored `artifacts/intelligence/`.

```bash
source cloud/env.sh
lab=research/intelligence
data=artifacts/intelligence
node "$lab/audit.ts"
./research/setup.sh --intelligence
node "$lab/experiment.ts" collect
node "$lab/experiment.ts" reflect
"$lab/.venv/bin/python" "$lab/train.py" --data "$data/positions.json" --out "$data/position" --resume
"$lab/.venv/bin/python" "$lab/train.py" --data "$data/observations.json" --out "$data/motion" --resume
"$lab/.venv/bin/python" "$lab/train.py" --data "$data/symmetric.json" --out "$data/symmetric" --resume
node "$lab/experiment.ts" evaluate
```

The trainer saves model, optimizer, random state and metrics atomically each epoch. Repeat the relevant training command with the same data and settings to resume. If the cloud filesystem is reset, regenerate the data and rerun from the recorded seeds. The committed [checkpoints](checkpoints) are the selected browser weights at initialization, epoch 1 and epoch 55. Reproduction writes separate outputs and leaves those files untouched. Evaluation checks exported JS decisions against validation totals before scoring. Use fresh splits for future model selection.

## Interactive training walkthrough

In **Pass timing**, select **Walkthrough** to carry over the current seed, or visit `/learn.html` directly for seed 12690. The overhead drawing uses the same simulation samples as Match Lab. **Next event** jumps to the next change of intent, contact record or end of play. Select a score to override the approach. Labels for modified situations come from new simulations, even if that situation never appeared in training.

**Watch from 0** replays all 61 sets of weights from a deterministic repeat of seed 17. The chart covers the same validation set at every epoch. Changing an input affects the current trial only. To regenerate the walkthrough after collecting and reflecting the original training data, run the following from the repository root.

```bash
research/intelligence/.venv/bin/python research/intelligence/trace.py --data artifacts/intelligence/symmetric.json --out artifacts/intelligence/trace --seeds 17
```

This verifies exact weight equality at epochs 0, 1 and 55 before writing the [epoch history](results/epochs.json). Only the walkthrough loads that file.

## Watch live

Open **Watch** under **Pass timing** or visit `/watch.html`. Browser mode trains from the original untrained weights on 1,000 starts and validates on 200 others. A production build simulates both pass timings for each fixed start and bundles the outcomes with Watch. Continuous builds and tests can generate the same outcomes locally. The browser still computes the inputs, shuffles the examples and runs Adam at one epoch every three seconds.

On a fresh development visit, Watch asks Vite for the [reference outcomes](../../tools/watch-reference.json) if a source module loaded in under 16 ms. The request has a 48 ms timeout to allow for a busy browser. The server checks the transformed Watch page, the loaded module graph and both sets of outcomes together. The reference covers two versions of the graph, before and after another visitor loads training history through Timing or Cloud Watch. The browser also checks the revision, seed ranges and checksums. If verification fails or takes too long, Watch samples locally. Reset can reuse completed sets from the same tab until an edit or server restart.

After a module invalidation, Watch can sample locally until the server restarts. An edit can safely leave the reference unused. To refresh it intentionally, run `node tools/pack-watch-reference.ts` from the project root. Compare both ranges with `packSamples()` in the live Watch page and the production sampler before replacing the file. No command updates it automatically.

This educational run has its own shuffle and sample size. The pitch replays the same opening at each epoch to isolate changes in timing. Browser mode uses seed 12000 and cloud mode uses seed 12690. The footer reports validation across the current fit. See the [startup and build measurements](watch-build.md) for timing and correctness checks.

For a cloud broadcast, run the Vite development server on port 3000 and open `/watch.html?cloud=1`. After generating the symmetric dataset, launch the PyTorch trainer from the project root.

```bash
research/intelligence/.venv/bin/python research/intelligence/train.py --data artifacts/intelligence/symmetric.json --out artifacts/intelligence/broadcast --seeds 17 --live
```

Use one broadcaster at a time. Live mode publishes the latest weights and validation history to an ignored JSON file and pauses three seconds between epochs. The read-only Vite endpoint serves that snapshot. The browser simulates the possessions locally. The last completed run stays marked finished until a new run begins. The standalone download supports browser mode only.

## Inspect why a score moved

[Research path and next experiment](next.md)

Choose an epoch, then **gained** or **lost**. Compare the same play before and after the update. A change in probability alone does not change reception. The chosen timing must change and the two timings must produce different control outcomes. Cloud reception counts 800 original starts once each. Their symmetric mirrors have the same outcomes. Browser training uses 200 starts. The percentage on the pitch estimates one pass. The score below counts completions across the validation set.

In cloud mode **Follow the training updates** reveals each optimizer step. Choose a batch, then expand the math for any training row, hidden unit and connected parameter. The gradient is averaged over both choices across the batch. The trainer saves PyTorch gradients and Adam moments after each step. The illustrative forward pass and single-row contribution are reconstructed in JavaScript from the pre-update weights, so small numerical differences from float32 are possible. All parameters update together. A single parameter's gradient cannot establish that it caused a particular reception.

The live trace uses the standard symmetric split and seed order. Each epoch stores a temporary batch file under ignored artifacts. Use one broadcaster at a time. To recreate the review quickly, append `--interval 0` to the live training command. Visit `/watch.html?cloud=1&epoch=12` after completion. The viewer compares epochs 11 and 12. The run finishes at its configured epoch count. **Best epoch** uses highest validation reception and breaks ties by lower validation loss.
