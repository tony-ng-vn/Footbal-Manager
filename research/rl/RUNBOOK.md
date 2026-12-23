# Runbook for an experiment owner

You own one experiment, one folder and one branch.
The [protocol](PROTOCOL.md) holds the rules. This page holds only the working order and the handover.
Your `experiments/<id>/BRIEF.md` states the question and the evidence so far. Its method is a starting point. Improve it when the evidence says so.

## Working order

1. **Trace the cause before training.** Measure the baseline and the room to improve on development seeds. Where the brief names a ceiling test, run it first. If the lever cannot matter, say so and move the lever.
2. **Register** the Expectation section of `REPORT.md`, with a number you expect.
3. **Start from the hand-written behaviour.** A zero correction or a bias toward the existing choice makes the first policy equal to the baseline. Checkpoint every generation.
4. **Iterate at least twice** through train, select and validate. A null is a finding. Push for a real improvement before accepting it.
5. **Final score once, then transfer**, as the protocol describes.
6. **Ladder and media.** Put the checkpoints on a ladder with `cli.ts ladder`. Pick clips from demo seeds where the same opening visibly diverges, and include one where the learned policy does worse. Write `results.json`, `ladder.json`, `media.json` and `card.md`. Check the clips record with `cli.ts record`.
7. **Promotion candidate, only if earned**, in its own commit.

## Branch and machine

- Commit small and often. Never push. Never commit on `main` or another experiment's branch. Never write to the `coordination` branch.
- Stay inside your experiment folder. A missing general hook follows the offline rule in the protocol and is listed under Shared changes.
- Ten cores are shared by nine sessions. Use the worker count in your brief and no more.
- Every Python process sets `OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1`.
- A foreground command stops after ten minutes. Run long jobs in the background with a log file and checkpoints, or in resumable chunks.
- Aim to deliver in about three hours. Keep the last thirty minutes for the final score, the report and the media manifest.

## Handover message

Branch, head SHA and worktree path.
Headline with its interval and the gained and lost counts.
Verdict in one word: win, null or loss.
Games, simulated minutes and CPU hours.
What is promotable and what is not.
The honest caveat.
Paths of `results.json`, `ladder.json`, `media.json`, `card.md` and the frozen TeamSpecs.
