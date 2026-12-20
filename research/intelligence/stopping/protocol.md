# Experiment 002 · How long should a player wait?

## Decisions before training

**Question.** Across the same fresh starts, does giving #8 another look before committing to a pass improve teammate control? A second question is whether any gain comes from more possible timings or fresher information.

**World.** Use the [001 generator](../../../src/pass-scenarios.ts), an independent rolling ball and the original 6 s physical deadline. The defender begins moving and continues the prior run for 0, 0.2, 0.4, 0.6 or 0.8 s, sampled uniformly from a separate seeded stream. Then the same screening/intercept controller takes over. All choices for a given start see the same opponent. The schedule is hidden. The ball and receiver initially stand still. This isolates timing. It cannot establish anticipation in open play.

**Policy.** At 0, 0.1, …, 1.0 seconds, while still waiting, #8 decides whether to begin approaching the ball or wait one more observation. Waiting at the final instant forfeits this opportunity. The rest of the simulation continues. The first approach is irreversible. A physical strike comes later and may fail. The one-second deliberation limit and 100 ms clock are experimental choices. The policy cannot change the target, force or approach.

**Measurement.** Replay all eleven possible start times to measure which leads to a first pass by #8 and controlled reception by #7. Generate each observation from the common path while still waiting. No model receives the seed, opponent instructions, labels, or future positions. A pilot on 100000–100399 had 270/400 immediate receptions. Perfect hindsight would reach 300/400. Keep all starts including the 100 with no successful timing. Never train by handing the network the hindsight maximum.

**Fit.** Train on 101000–104999 and select on 110000–110799. The 7 inputs are the six exact present pass-frame features from 001 (including both velocity components, reflected laterally), plus remaining time fraction. Use 16 tanh hidden units, two independent logits, Adam at 0.01 and batches of 128 scenes. For each epoch freeze the previous policy. Go's target is the actual label for starting at that instant. Wait's target is what the frozen policy achieves when given the next observation, computed backward along the path. No bonus for waiting or for acting fast. All 11 slots contribute to the mean binary cross-entropy. At deployment issue the first Go with a score at least as high as Wait. No lookahead. Run 40 epochs each, seeds 17, 41 and 73. Show seed 17 live, including initialization. Select among trained epochs by validation reception, then lower validation loss, then earliest epoch. Select training seed by the same validation rule with seed order as final tie break. The Wait targets can change across epochs. Do not interpret loss as a fixed calibration benchmark across controllers.

**Comparisons.**
- Begin immediately, always delay 0.35 s, the fixed 001 model, and the best constant delay on the 11-slot grid selected on validation. Show the unattainable hindsight ceiling separately.
- Train a matched policy fed the opening sighting at every time, with the same clock and architecture. Train a direct first-sighting model choosing one of 11 start times. It has the same training labels and a larger output layer. These are stronger comparisons than an immediate pass alone.
- Evaluate all three seeds of the repeated policy as a stability check. Decide whether to try a further change on validation only. Record any changes before opening final evaluation.

## Frozen evaluation plan

- Primary group: 120000–121999, same mixture. Compare paired reception with starting immediately, with the matched opening-sighting policy, and with the direct planner. Show differences with approximate paired 95% intervals across independent seeds. These are descriptive intervals for fixed policies.
- Unseen intermediate commitment lengths: 130000–131599, sample 0.1/0.3/0.5/0.7 s using the same independent stream. Longer passes: 140000–140999, 16–18 m under the training mixture.
- Matched behavior checks: 150000–150799, repeat each opening against all five training commitments. Report each stratum individually. Identical starts cannot provide evidence of a hidden difference until a visible motion changes. Measure whether the selected policy actually alters its choice across these versions and what that buys. Never count five copies as independent evidence.
- Measure all starts, clean receptions, defender control, loose balls, any attacking retention, delay distribution, expiry, time to first kick and change relative to immediate. Never infer a tactical reason from a score. Verify live policy against the same simulator's fixed starts. Use the frozen results to design the next experiment, never to select winners.

**Interpretation.** Success against a fixed delay alone would support learning useful timing. Evidence that fresh information helps must also beat policies restricted to the opening view and survive unfamiliar conditions. The comparison does not establish that the player predicts trajectories or thinks like a human.

## Diagnosis and follow-up before fresh evaluation

The original nine fits are locked in `selection.json` and `frozen.json` (SHA-256 `9342cb22013fe7137f1ac7693919b2b494681847264d7b22d3ab30f20b1435af` for the latter). No test group has been opened. None of the 40 live checkpoints recovered any of the 56 validation failures that were recoverable by delay. On training, 81 of 82 starts needing multiple waits never supplied a positive opening advantage for waiting. Exact replays and an independent update audit found no consequential mismatch. Training-only feature standardization and a loss restricted to disagreements did not consistently improve validation. These exploratory diagnostics will not enter final selection.

Separate three issues on validation, using the same 40 epochs and seeds 17/41/73.

1. Add one optional feature, the defender's projected lateral offset when a ground pass would reach their depth. Use only current velocity and a short unopposed kicking calibration. No private instructions, actual future position or timing threshold.
2. Replace the two outputs with predicted reception at each remaining delay. Train on every feasible delay from each observation. Reconsider each 100 ms until the best delay is zero. Waiting can now be associated with success two or more decisions away without an earlier policy having to discover the entire sequence first. This changes the output layer and supervision together. Preserve the two-output control and test with and without the feature.
3. Compare against training on all five responses per training opening. Preserve the number of optimizer steps by grouping each opening's five trials. Keep the originally sampled single-opponent validation. Use all starts for scoring. Evaluate rescued, sacrificed and clean receptions alongside total reception. Never count the five copies as five independent openings.

Select the follow-up configuration by mean validation receptions across three initializations. Break ties by fewer sacrifices then simpler inputs. Retain the original protocol's per-fit checkpoint rule. Freeze before test. Compare the chosen follow-up with an opening-only plan using the same training and feature recipe. Test all three initializations for consistency. The control conditions and matched information bounds remain descriptive. Any later variant requires new untouched seeds for confirmation.

### Frozen follow-up selection

The eight-condition sweep picked the full delay curve with projected separation and the original single opponent per opening. Its three validation counts were 570, 570 and 569. Seed 17 epoch 38 won the loss tie-break. The matched opening-only control is seed 17 epoch 36. The [frozen challengers](results/challengers.json) have SHA-256 `1d9b1a083126db7bd32c109ee9daf867362936483a1ef68a875c2e8a8d3fc7b1`.

A separate diagnostic using scikit-learn Extra Trees (128 trees, minimum leaf size 8, defaults otherwise) estimated change from acting immediately at each of eleven slots from the first observation. The projected input with five matched opponents did best on average on validation. Evaluate this recipe on the same new starts, showing all three seeds with 41 primary by its validation result (574/800). This is an exploratory independent benchmark. Also diagnose the effect of practicing against one consistent opponent on training and validation only. No new winner will be chosen on the evaluation groups.
