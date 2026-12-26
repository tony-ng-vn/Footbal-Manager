# Football experiments

Use this workflow to compare pass timing policies on the same 2v1 plays.
**Keep the existing game controller.**
The small models either matched immediate play or failed to keep their gains against unfamiliar reactions.

## Reproduce a result

Run from the repository root with Node 24 or newer.
In Codex Cloud, first run `source cloud/env.sh` in Bash.
The first command replays the pilot from saved weights without training.
The other commands train three candidates and stop after independent validation.

```bash
python3 research/experiments/run.py --replay
./research/setup.sh --intelligence
py=research/intelligence/.venv/bin/python
"$py" research/experiments/run.py --validate-only --live
```

Open `artifacts/experiments/timing-pilot/replay.html` or `validation.html`.
To replay the larger study, add `--config research/experiments/projection.json` to the first command.
For the original pass and individual optimizer updates, see the [standalone viewer](../../results.html).

## Run a new study

1. Copy [pilot.json](pilot.json), choose a new `id` and state one hypothesis.
   Read the [prior decisions](protocol.md) and record the baseline, changed variable, groups and rule for continuing before training.
   Each candidate specifies a name, controller, random seed, hidden width and learning rate.
   See [paired targets](paired.json), [imitation](imitation.json) and [the matched control](projection.json) for alternatives.
2. Select on openings from 110000 after practice from 101000.
   Set `validationFirst` in 270000 through 279999, and `first` in 300000 through 999999 for consecutive primary and unfamiliar groups.
   Check active worktrees and previous studies for overlaps.
   Both ranges must fit entirely in their respective pools.
3. Run `"$py" research/experiments/run.py --config PATH --validate-only`.
   Inspect `validation.html` before deciding whether to proceed.
   The trainer calls the selection rows in `data.json` "validation" for compatibility with Experiment 002.
   The independent validation group never enters training or checkpoint selection.
4. If the study passes its rule, repeat the command replacing `--validate-only` with `--resume`.
   This scores the frozen choice and writes `summary.json` and `report.html`.
   A new plan can do all phases unattended in one command without either flag.
   Use `"validationOnly": true` to keep a study closed at validation.
5. Save the plan, decision and limitations.
   For an evaluated study, copy `summary.json` and `frozen.json` into `research/experiments/results/ID/` and verify with `--config PATH --replay`.
   For a stopped study, save `validation.json` instead.
   Keep the large datasets and training state in ignored `artifacts/`.

### Recovery and budgets

Runs live under `artifacts/experiments/ID/`.
The pilot allows two simulation workers and 180 seconds per attempt.
Training uses one CPU thread.
Use `--max-seconds N` to change the time limit up to 3,600 seconds.
Exit 124 means the time budget expired.
Add `--resume` to the same command to reuse completed stages, cached simulation blocks and saved optimizer state.
An interrupted validation-only run still stops at validation when resumed.
If the requested page is missing or incomplete, a bare resume rebuilds it and stops for review.
A review requested with `--no-report` requires only the complete `validation.json` file.
If you add `--validate-only` to an existing unattended run and that switch fails to save, retry with the flag.
A bare resume follows the last saved request.
After reviewing the exported validation scores, use `--resume` without `--validate-only` to proceed.
Keep the runtime, code and plan unchanged when resuming.
Use `--repeat NAME` for a new fit and `--no-report` for JSON only.

Before the first final score, Git worktrees reserve both ranges in the common Git directory under `football-research/holdouts.json`.
Source archives use `artifacts/experiments/holdouts.json`.
Only the same study, method and frozen policy may repeat those starts.
The [method record](results/methods.json) ties the reviewed recovery fixes to the original scoring method.
Changes to the physics or evaluation code require fresh final groups.
Separate clones see each other's reservations after the records are committed and shared.
CPU implementations can give slightly different fitted weights.
Use `--replay` to verify the published scores in that case.
New fits need fresh ranges.

### Offline reports

These commands use saved scores without running the simulator or importing PyTorch.

```bash
lab=research/experiments
python3 "$lab/report.py" "$lab/results/project-distance/summary.json" --out artifacts/projection.html
python3 "$lab/report.py" --history "$lab/results" --out artifacts/history.html
```

History accepts individual files or folders, marks repeats and overlaps, and never pools results.
To compare cold, cached and resumed attempts, pass `artifacts/experiments/timing-pilot` as the folder.

The published timing-pilot and project-distance diagrams and contact viewer use the engine from
`dac9267d062272e28d61bc32b56eaa8e23d96bbc`, before ball spin decay changed.
Keep that commit in local Git history to build those replays. The report extracts it to a temporary
directory and verifies the physics and outcomes. Plain reports and history need no Git checkout.

For pitch diagrams, add `--with-plays` to the single report command.
Node replays the first saved rescue and loss and checks their outcomes before drawing the ball and player paths.
When the selected model changed no receptions, the report shows the frozen forecast instead.
The resulting file opens offline without JavaScript.

### Compare the same play against different reactions

Use Node 24 and Python 3 to build an interactive replay.

```bash
python3 research/experiments/report.py --contacts --out artifacts/contacts.html
```

Open the file in a browser with JavaScript enabled.
Change either defender's run and step through both pitches at the same time.
The table shows all eleven approach times against all nine reactions.
The three [saved examples](results/project-distance/contacts.json) come from selection.
The command replays those openings locally without training, a server or any new final starts.

## Research decisions

| Question | Evidence and decision |
| --- | --- |
| Can a timing habit transfer? | [Experiment 001](../intelligence/README.md) gained 72 of 1,200 passes in one pattern and lost 101 against immediate reactions. Keep testing different opponents. |
| Does another look help? | The [Experiment 002 forecast](../intelligence/stopping/README.md) gained 123 of 8,000 over immediate play but only five over its opening plan. Keep those comparisons separate. |
| Does remembering the opening transfer? | The [earlier sighting comparison](../intelligence/stopping/results/early-transfer/README.md) lost a net 17 and 18 receptions in two unfamiliar groups of 10,000. Neither change was conclusive. |
| Can the passer use a position seen before the first available start? | The [position study](../intelligence/stopping/lead-in/README.md) gained 15 receptions in one unfamiliar group of 20,000 and lost eight in the other, with fewer clean passes in both. |
| Is looking twice as often useful? | In the [development comparison](../intelligence/stopping/cadence/README.md) faster sightings added no possible receptions while starts stayed 100 ms apart. |
| Can a player use more start times? | The [learned timing comparison](../intelligence/stopping/finer-starts/README.md) changed 1,434 plans in 20,000 openings with no consistent advantage against unfamiliar reactions. |
| Can earlier plays reveal a defender's habits? | [Motion memory](../intelligence/stopping/opponent-history/README.md) gained 423 and 326 receptions over a neutral forecast on 96,000 decisions per persistent group. It lost 133 and 205 against independent reactions. Keep testing against immediate play. |
| Can the passer learn from its own attempts? | On [ordinary passes](../intelligence/stopping/ordinary-passes/README.md), earlier observations gained 833 and 893 receptions per 192,000 against stable habits. Watching after contact added 93 and 151. Immediate play still led in the first group. |
| Do small models improve timing? | The [pilot](results/timing-pilot/summary.json) changed no final receptions. [Paired targets](results/paired-targets/validation.json) and [imitation](results/copy-opening/validation.json) stopped at validation. |
| Can projected motion help? | The [matched student](results/project-distance/summary.json) gained seven of 4,000 and lost two of 3,000 on unfamiliar reactions. Neither change was conclusive. |
| Can one delay help and hurt? | On [identical openings](protocol.md#contact-results), a different response reversed the value of waiting on five of 31 delayed student plans. Check whether another delay works for both responses. |
| Can we take fewer sightings? | [Sparse attention](../intelligence/perception/README.md) saved about 19% of sightings and reversed eight receptions across two conditions. Keep the original reader. |
| Can a player retain a useful habit? | [Saved experience](../experience/README.md) gained 28 over pooled practice and cost 101 versus immediate play after an opponent switch. Test changes of opponent before promoting habits. |
| Does the support foot hold? | [Lower grip](../body/transfer/README.md) increased sliding and reduced successful step recoveries from 12 to 10 of 12. Keep the full body offline. |
| What else can the player change? | See the separate [movement studies](../intelligence/experiment-003/README.md) and [kick strength comparison](../intelligence/power/README.md) before adding actions. |

Use the [regression check](../../simulation-engine/README.md#check-for-a-regression) to compare collection time and check row parity.
The [pilot measurements](protocol.md#pilot-cost-and-recovery) include training and live evaluation.
