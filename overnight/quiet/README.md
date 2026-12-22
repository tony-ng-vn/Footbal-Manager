# Verifying the quiet match audit

The [handoff](HANDOFF.md) explains the decision.
The [findings](findings.json) collect the three outcomes and the failed predictions.
The default verification command reads existing data and runs no matches.

## Verify saved evidence

Start at the root of the reviewed fa0d8af checkout.
Set Q to the absolute path of this quiet folder.
The original exchange is the folder immediately above it.

```sh
sh "$Q/verify.sh"
```

The wrapper uses the existing agent-process, slot.py, Python standard library, Git and Node v24.13.0.
It starts one low-priority check with a 150-second outer guard.
It checks relative SHA-256 manifests, the pre-repeat freeze, all receipt hashes, the research patch and the independent JSON reports.
The patch adds only research/phase1/quiet files.
Verification applies it in temporary storage under this folder, compares every source byte and uses the extracted verifier to check the saved evidence.
It never applies the patch to the working checkout.
The [original producer code](producer/) is retained for inspection.
The authoritative inputs remain in the exchange, listed relative to this folder in [INPUTS.sha256](INPUTS.sha256).
Large event and frame streams are not duplicated.

## Reproduction from the original inputs

These are the recorded run steps for a future authorized reproduction, not part of the default check.
They require the same local limiter, machine budget and sealed input files.
Use the original quiet folder for the scripts, or point CODE at research/phase1/quiet after applying quiet.patch to a disposable reviewed base.
Use an empty output directory, separate from the sealed evidence.
The corrected path reconstructs 9898107 once.
It does not spend another full match on the already recorded signed-zero failure.

```sh
set -eu
CODE="$Q"
export QUIET_EXCHANGE="$(dirname "$Q")"
export QUIET_OUT="$(mktemp -d "$Q/reproduction.XXXXXXXX")"
cp "$CODE/PROTOCOL.md" "$CODE/PREDICTIONS.md" "$QUIET_OUT/"
run_quiet_check() { sh "$CODE/source/run.sh" "$@"; }
run_quiet_check audit index
run_quiet_check audit comparison
run_quiet_check replay index --dry
run_quiet_check replay index
run_quiet_check replay comparison
run_quiet_check check index
run_quiet_check check comparison
run_quiet_check check sensitivity index
run_quiet_check check sensitivity comparison
run_quiet_check check freeze
run_quiet_check audit repeat
sh "$CODE/recovery/retry.sh" roundtrip
sh "$CODE/recovery/retry.sh" repeat
run_quiet_check check repeat
run_quiet_check check sensitivity repeat
run_quiet_check bundle assess
run_quiet_check bundle verify
```

Each command is admitted separately and stops on failure.
The wrapper reads only the prescribed games.
A fresh run changes the local freeze timestamp, timings and derived file checksums.
Compare the actual game hashes, counts, selected example and alternative digests with the originals.
Keep the truth checks and the applied Joint source identical.

## Evidence guide

The prefixes index, comparison and repeat denote 9898104 111D, 9898104 111 and 9898107 111D respectively.
Event indices and physics substeps start at zero.
Each file ending in -events.json records the sealed hashes, independent counts and event indices of the first arrivals.
Each -trace.json contains the full-precision example, aggregate choices, shot plans, contact witnesses and identity checks.
The identity.events field counts physical impulses only.
The events field in -events.json counts all ordered events.
Each -choices.csv.gz contains one row per fresh choice, including restarts, with numeric display values rounded to four decimals.
A target count greater than zero means that at least one shooting aim was scored.
The action that won is chosen.
A positive nCmd counts powered request ticks under the same player and chosenAt.
The nStrike and releaseIndex fields refer to matched powered physical releases.
A passive touch or a strike under another action is recorded separately.
The preRisk column names the best option after preparation cost and before lane risk.
The alt column gives the winning action when only the pass directness coefficient is exchanged on the same recorded options.
The switch field includes changes between two receivers.
No rescoring was sent to the match.

The -checks.json files give a second-language recount, pressure and distance bands, event windows and a clock check.
The -sensitivity.json files vary the end of each entry window and document the lateral split.
Goal-centre distances use the player's perceived ball at the decision.
The alternative physical ball count within 20 m was identical in each game.
The goal-area width split and four-second clusters were exploratory on the first pair and frozen for the repeat.
A cluster is a group of a team's decisions with consecutive gaps of at most four seconds in the same half.
It does not award possession.

The [frozen observer](source/probe.mjs) aggregates the complete playable 20 Hz stream, excluding both end-of-period dummy decisions.
The engine advances at 120 Hz.
The original event.decisionTick identifies the active request and intent.chosenAt identifies the earlier aim.
The six passive hooks in [observer.diff](observer.diff) apply to the Joint snapshot only.
The recorder separately observes each published frame.
The [serialization change](serialization.diff) is confined to the postgame kickoff array, after the strict live check.
The pre-freeze aggregate check command named check verify is superseded by bundle verify.
The former compared one tuple to its JSON array representation.
The latter checks the entire serialized output and rejects a one-tick corruption.
See [the original receipt](verified.json) and [the failed checks](REJECTION.md).
