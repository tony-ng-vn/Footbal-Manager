# Check corrections

The first live boundary test failed because the original movement loop returned no online callbacks.
See [the recorded failure](red.txt) and [the passing test](live-pass.txt).
The added boundary lets the world finish a segment before deciding.
The original schedules and scores are still identical.

The first stride guard used the near ball as an example of a successful raw stride transfer.
The recorded data show a weak repeat there.
The adjusted test checks that failure and separately uses the earlier ball for a genuine raw transfer that earns no swing credit.
See [the incorrect fixture assumption](stride-fixture-red.txt) and [the passing guards](policy-tests.txt).

A local report helper named numbers.py shadowed Python's standard module.
It failed at import.
The helper is now [summary_counts.py](summary_counts.py).
It only reads archived results.
No simulation or threshold was changed.

An additional verifier hashed an in-memory object with keys in the order rows and summary against one in the order summary and rows.
The two child payloads were already identical.
The [failed wrapper check](repeat-envelope-red.txt) is retained.
The [corrected verifier](verify.mjs) compares each child payload and the actual saved JSON and decompressed JSON Lines separately.
The [control](repeat-controls.txt), [validation](repeat-validation.txt), [final](repeat-final.txt) and [broader](repeat-broad.txt) outputs matched exactly.
None of these reporting fixes changed the selected method.

A [table check](handoff-rounding-red.txt) found double rounding in the prose summary.
The measurement table now rounds planar meeting error, marker drift and exit braking directly from the full-precision results.
No event or score changed.
