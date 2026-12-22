# Retained failed check

At 13:18:15 UTC the first 9898107 replay exited with code 1 in the postmatch observer.
The check compared the live two-kickoff array with a JSON array already read from disk.
Node 24.13.0 reported ERR_ASSERTION, deepStrictEqual, in probe.mjs at line 248.
The diff showed negative zero at the two starting takers and positive zero in the receipt.
The failure preceded export and no trace, choices file or scratch snapshot survived.
The rejected attempt appears in usage.jsonl and counts toward the CPU total.
The first source preflight had independently rejected default Node 26 before it could start a simulation.
The job wrapper now chooses the existing Node 24.13.0 for this task alone.

The recorded formations put the taker at y = sign times zero.
Opposite kickoff direction makes this negative zero.
The [round-trip test](recovery/roundtrip.mjs) reconstructs these exact formations without playing a match.
Its [result](roundtrip.json) shows both signed-zero differences and rejects each positive perturbation.
The [only recovery edit](serialization.diff) serializes the observer copy of the starts at the end, after the raw formation equality checks already passed and all frames were recorded.
The correction does not alter the predeclared analysis, controller, fixture, events, frame hash, path, score or coach digests.
The lead authorized one extra admitted replay of the same game after this failure, inside the original total budget.

## Post-run verification

The first aggregate Python comparison failed on one tuple in the comparison game.
The saved JSON represents the identical sequence as an array.
The [final verifier](source/bundle.py) checks the exact serialized bytes and confirms that changing the decision tick by one fails.
All six reports and the findings file matched without changing their contents.
When packaging resumed, a path filter initially matched its own literal prefix and halted before creating the patch.
The filter now checks the actual home directory and the packager verifies any already saved input against its original bytes.
