# Should I start the pass or take another look?

**Keep the current game controller.** On 4,309 new decisions from 192 openings, the chosen model rescued five direct receptions and spoiled nine. The estimated difference was −0.09 percentage points (approximate 95% interval −0.25 to +0.07). That is too small and uncertain to justify changing Match Lab.

A decision here is an opportunity to start a kick, including times the player never gets a foot to the ball. Several decisions can belong to the same passage. A direct reception requires another teammate to establish control within two seconds of the pass, at least two metres to first contact and no intervening touch by another player. The receiver need not be the intended one. The [protocol](protocol.md) defines the cutoffs, corrections and limits.

## Training

We generated 9,760 opportunities in 432 headless practice games. Only 749 had a different direct outcome across actions. We used those comparisons to update the same three models over 27 rounds. There are no labels telling the player which situations to wait in. The alternatives come from replaying the same moment with one changed decision.

| Policy | Direct on 2,178 validation decisions | Direct on 4,309 test decisions |
| --- | ---: | ---: |
| Always start immediately | 238 | 453 |
| Wait one observation and retain the plan when still valid | 192 | 385 |
| Wait one observation and reconsider | 181 | 388 |
| Network with player and opponent information | 240 | 447 |
| Network with the body and proposed pass only | 242 | 454 |
| Linear model with all information, selected on validation | 242 | 449 |

The tie went to the earlier checkpoint, after 160 matches. Under pressure the selected policy managed 399 direct receptions versus 402 for immediate play. In 143 situations another choice could have rescued a pass. The model identified five of them. Hiding estimated opponent velocities changed 242 choices by the full network. Its direct count went from 447 to 450. Using a cue is different from using it well.

## Letting the players decide again

Every opening also ran four complete minutes with the original rules on both sides, the chosen model on both sides, and the two mixed lineups with sides swapped. All 768 minutes passed the engineering checks. They still produced rapid contacts.

| Equal team time | Open-play direct / attempts | Turnovers | Shots | Goals |
| --- | ---: | ---: | ---: | ---: |
| Original against original | 487 / 2,111 | 1,485 | 983 | 171 |
| Trained against trained | 481 / 2,148 | 1,544 | 961 | 176 |
| Original in mixed games | 484 / 2,155 | 1,493 | 1,010 | 175 |
| Trained in mixed games | 480 / 2,137 | 1,499 | 938 | 162 |

The longest repeated deferral was 30 observations, or 1.5 seconds. Training changed one decision at a time. A policy applied repeatedly can find itself in situations the original players seldom reached. Future practice should include the consequences of its own previous decisions. Physics work comes first because the receiver and defender can still pin the ball between their boots.

## Reproduce at d505da4

Use the existing CPU PyTorch environment and Node 24. A new practice loop starts from a fresh directory. It can stop after any round and resume at the next one with the same weights and optimizer. There is no background schedule. The saved [selection](selection.json), [test results](results.json) and [rounds](training.csv) belong to this simulator version.

```bash
source cloud/env.sh
lab=research/small-match/release
py=research/intelligence/.venv/bin/python
out=artifacts/release-practice
"$py" -B "$lab/train.py" train "$out" --rounds 27
node "$lab/sample.ts" 1001 96 go delay reconsider > "$out/validation.jsonl"
"$py" -B "$lab/train.py" select "$out"
node "$lab/compare.ts" "$out" 1201 192 > "$out/test-all.jsonl"
python3 "$lab/report.py" "$out"
```

To replay the frozen selection, use the saved `selection.json` in the output directory and run the validation sampler, comparison and report. The JS controller verifies the validation counts before testing. A new study must use new test openings.
