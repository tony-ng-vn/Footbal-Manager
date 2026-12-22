# Project 12. Receiving on the move

**Keep the current controller.**
A player can deliberately meet the ball on the move and act again.
The frozen adjustment saved five new kickoff situations in both rotations.
It changed neither the number of moving receipts nor the moving follow-ups in the independent pressure test or the short ordinary games.

On 9862406, home-7 received at 3.13 m/s and physically carried the ball 0.554 s later before another foot intervened.
On 9862012, the trial lost a successful carry.
Away-4 struck 48 ms before the runner's attempted pass connected.
See [the paired plays](PLAY.md), [all results and failure counts](RESULTS.md), [the feedback array](feedback.json) and [the self-contained source patch](receive.patch).

## Decision evidence

| Fresh comparison | Attempts | Moving sequences, default to trial | Gained / lost | All second actions, default to trial |
| --- | ---: | ---: | ---: | ---: |
| Closing kickoff | 128 | 32 to 42 | 10 / 0 | 76 to 86 |
| Isolated kickoff | 128 | 34 to 42 | 8 / 0 | 62 to 70 |
| Overhit pass | 128 | 0 to 0 | 0 / 0 | 0 to 0 |
| Changed opponent kick-ins | 256 | 24 to 24 | 0 / 0 | 148 to 152 |
| Ordinary 3v3, eight seconds | 12 | 1 to 1 | 0 / 0 | 9 to 9 |
| Ordinary 11v11, eight seconds | 12 | 6 to 6 | 0 / 0 | 6 to 6 |

A moving sequence requires a physical touch in a zero-swing receive request at body speed at least 1 m/s, then an aimed powered strike of at least 1 m/s within 1.25 s before any other player or whistle.
Count every opening, including failed deliveries.
The stricter directed check rose from 22 to 30 on the new closing kickoffs but stayed 6 of 256 on the changed pressure panel.
There were still eight closing kickoffs with an opponent control or strike before a successful follow-up.
The first such event was a strike in six of those eight versus zero in the baseline.
The 11v11 successes all came from team 0, and speed there is sampled at the next 20 Hz frame.
These prefixes establish ordinary execution only.
No integration gate was passed.

The old 12 versus 34 moving sequences per 64 were partly a result of approach geometry and the response to the defender during support.
The 12 side completed 62 second actions in total versus 42 on the 34 side.
The two entry settings changed initial offset and velocity together.
Splitting those variables produced 10 and 6 moving sequences in the two crossed combinations.
Removing only the focal player's marker sight until release reversed the ordering to 24 and 6.
Both whole-team rotations retained the geometry.
No future observation was needed.

Four independent changes were tested on the same 912 development openings.
Round 4 changed only the drift time in receiveFacing to account for the shorter upstream reach of a turned boot.
It improved the closing test but tied on moving kick-in sequences and added two in-place boot flags.
Round 5 moved the destination along the pass by one boot length and reached 110 moving sequences on 128 kickoffs.
Only two of the 110 had no intervening same-runner impulse before the powered action.
In the independent pressure test it lost 102 previously successful second actions and gained 16.
Round 6 redirected the step using a visible projected outlet, and round 7 tapered the extra travel as the ball approached.
Both lost second actions.
No trial qualified, so only round 4 was [frozen for falsification](FREEZE.md) on the 1,088 fresh openings.
No tuning followed the freeze.

**Next test.**
Vary what the receiver sees during support, then restore normal observation before the same live delivery.
Record whether the changed run reaches the ball with enough time and boot position for the very next physical touch to be powered.
Require retention of the slow successes as well as movement and directed progress.
Use new starts, a longer independent delivery and the same tested markers.
The changed kick-ins were all too short for the 0.8 s comparison in the [arrival study](../../receipts/arrival-notes.md).
See [source implications and limits](SOURCES.md).

## Source, scope and verification

The isolated worktree is $EXPERIMENT_CHECKOUT.
Its branch is t3/football-12-receive-and-move-under at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Coordination still pointed at 38e33b92d94c68ce96c3c90715a6892daf056bcf at the last read.
Nothing was committed, staged, sent or published.
The old handoff, study sources, patches and results remain intact.

The new [patch](receive.patch) is cumulative against that base.
Do not stack it on the old receive patch.
It includes the frozen round 3 opt-in and the original four research files for reproduction.
The old movingReception option stays off in the new trials.
Only src/small-match/player.ts changes in gameplay.
The new prepareReceive hook receives the private belief and suggested target and facing.
It can change only that receiving step in this experiment.
The four proposal implementations live in research/phase1/receive/moving/prepare.ts.
One player's personal touch ends intervention for that player in the measured opening.
The ordinary prefixes opt in the opening team independently.
No opponent policy, pass scorer, underlying sensor, motor, rules, collision or ball update changed.
No game outcome uses a research label.

The [reach patch](../../reach/interpolation/reach.patch) shares player.ts but edits chooseKick at base lines 198-207.
It checks for absent meeting points and pass times.
This study changes the options, receiveFacing and receive branch, plus the previously frozen opt-in after contact.
There are no shared edited lines.
The reach patch was only read.
Combining the changes could alter which passes occur or what the runner later tries.
Recheck the fixed incoming deliveries and separately measure natural pass selection if the two are ever combined.

- All [32 focused tests](tests.log) passed, including the old reception regression, a real lost success, a slide, a hidden movement and the standard player, match and outlet tests.
  The initial new test failed before the private proposal was connected.
- [Verification](verify.json) checked all 4,736 trial rows against their paired baseline and recomputed the group reports.
  All categorical outcomes mirrored.
  Replaying 56 trial rows per method and holdout reproduced all 280 grades, plus 112 baseline grades.
  [Frozen file identities](controller-blobs.txt) still match.
- Project TypeScript checking passed using [the dependency lookup config](project-check.json) and the existing installation read-only.
  The runtime, proposal and lab also passed a targeted strict check.
  An extra strict check including all research files reports TS2322 at research/phase1/receive/study.ts:93.
  The old optional focus expression admits an empty string where the mean accepts only numbers or undefined.
  The same error reproduced on that frozen file alone, whose original blob begins bb19dbd.
  It was left untouched.
  It is outside the project's normal TypeScript include list.
- Forward application was checked against the clean index at the base and reverse application against the tested files, with no whitespace errors.
  The patch includes 17 files, new tests and scripts, and no generated results or machine paths.
  The patch Git blob id is d30319cdef8b43cefff33dfc1ba90f603011b1db.
- This cycle started at 11:55:45 UTC on 22 December 2026.
  It used about 34 minutes wall time and [63.59 measured child CPU seconds](cpu.jsonl), or 65.09 with the meter's margin.
  The largest admitted job used 5.43 CPU seconds.
  Shared-slot waits are outside those job times.
  No installs, workers, browser, GPU or background sessions were used.

## Reproduction

Use the patch on the specified base or the already edited assigned worktree.
Run from the repository root with Node 24 or newer.
The runs here used Node 26.15.0.
Use a new empty result directory and copy meter.py into it, since the evidence writers use exclusive creation.
Respect the shared load and memory check and stop on denied admission.
The arguments to the wrapper are logged in [cpu.jsonl](cpu.jsonl).
The original r3.json is optional for the archive equality checks.
Omit that last argument to run the study from the patch alone.

```sh
root=$PHASE1
sourceFolder="$root/receive/moving"
out="$(mktemp -d "$sourceFolder/repeat.XXXXXX")"
cp "$sourceFolder/meter.py" "$out/meter.py"
lab=research/phase1/receive
study="$lab/moving"
run_receive_check() {
  ~/.local/bin/agent-process run --name phase1-receive-moving --ttl 180 -- \
    python3 "$root/slot.py" python3 "$out/meter.py" \
    node --single-threaded --v8-pool-size=1 "$@"
}
run_receive_check "$study/panel.ts" "$out" diagnose "$root/receive/r3.json"
run_receive_check "$study/panel.ts" "$out" development "$root/receive/r3.json"
run_receive_check "$study/isolate.ts" "$out"
run_receive_check "$study/study.ts" "$out" r4 drift
run_receive_check "$study/study.ts" "$out" r5 travel
run_receive_check "$study/study.ts" "$out" r6 outlet development r5
run_receive_check "$study/study.ts" "$out" r7 taper development r5
run_receive_check "$study/controls.ts" "$out"
run_receive_check "$study/cases.ts" "$out" r4=drift r5=travel r6=outlet r7=taper
run_receive_check "$study/panel.ts" "$out" validation
run_receive_check "$study/study.ts" "$out" held drift validation
run_receive_check "$study/cases.ts" "$out" held=drift
run_receive_check "$study/prefix.ts" "$out" three
run_receive_check "$study/prefix.ts" "$out" eleven
run_receive_check "$study/explain.ts" "$out"
run_receive_check "$study/verify.ts" "$out"
run_receive_check --test --test-concurrency=1 --test-isolation=none \
  "$study/moving.test.ts" "$lab/receive.test.ts" tests/small-match.test.ts \
  tests/small-player.test.ts tests/eleven-outlets.test.ts
run_receive_check ~/Desktop/Footbal-Manager/node_modules/typescript/bin/tsc \
  --noEmit -p "$sourceFolder/project-check.json"
```

The compressed row files are ordinary gzip JSON arrays.
Use [the predeclared protocol](PROTOCOL.md) for definitions, [development gains and losses](cases-r4.json), [held-out changes](cases-held.json), [private counterfactuals](controls.json.gz) and [the final grouped report](held.groups.json).
The detailed game traces are separate gzip files.
The unchanged controller remains the recommended baseline.
