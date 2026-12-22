# Local resource accounting

The cycle began on 2026-12-22 at 11:53:20 UTC.
Its stricter wall limit is 13:08:20 UTC, earlier than the separate 07:12 Central cutoff.
The budget was 130 CPU seconds in batches at most 40 seconds each.
The [job wrapper](job) uses agent-process with a 39 second TTL, no port, and the shared slot.py limiter.
The shared slot is exclusive, sets niceness 16, checks CPU load and memory pressure, and suppresses numerical parallelism.
The [Node wrapper](run) selects single-threaded execution.
Tests specify one test at a time, with no test isolation workers in the combined runs.
The existing dependency resolver reads the installed three package.
No machine setup was modified.

The [accountant](measure.py) charges the larger of child user plus system time and elapsed time after admission.
It stops admitting active work at 120 charged seconds and limits each child to the smaller of 33 seconds, the internal remaining allowance and the time left in the outer TTL minus a margin.
After the first five rounds an additional time check prevented a child from starting when the queue used most of the outer TTL.
For the first ten fresh batches a start required eight seconds remaining.
The final two used six seconds based on observed runtime.
These changes only affect whether the payload is admitted.
No batch changed its treatment, starting keys or ordering.
Waiting for the lock is inside the wall limit and outside child CPU accounting.

The [snapshot](account.json) through the source, report and patch proof at 12:42:54 UTC contains 52 accountant entries over 2974.5 wall seconds.
It records 106.611704 child CPU seconds and 109.356933 seconds of charge.
The largest child CPU time was 4.794234 seconds and the largest elapsed payload time was 4.771865 seconds.
Allowing an additional estimated 100 ms per recorded entry for startup would bring the snapshot to 114.557 seconds.
That allowance is a sensitivity calculation.
The measured counter excludes its own startup, the launcher and the agent's ordinary text reading and editing.
The [snapshot ledger](compute-through-proof.jsonl) is immutable.
[The live ledger](compute.jsonl) includes later documentation and integrity checks.

The snapshot includes the two failing checks described in [the failure log](FAILURES.md) and five short remaining-time deferrals, all recorded even when the payload was skipped.
One separate queue wait hit the outer TTL before a payload or accounting record appeared.
It is preserved in [the outer launcher log](fresh-responseWide-1c.txt).
Fresh runs were never replaced, sampled adaptively or resumed from a partial trajectory.
The ordinary first batch and first response batch were then repeated independently in full.
[Their compressed bytes match](repeat.txt).
The final [coordination check](coordination-end.txt) found no outstanding applicable orders.
All admitted work used one shared slot and the local checkout only.
