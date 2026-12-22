# Local resource accounting

Work began on 2026-12-22 at 07:19:26 UTC.
The wall limit was 08:59:26 UTC.
The assigned maximum was 155 CPU seconds with 45 seconds per admitted job.
The measured payload limit was 38 seconds, with an outer 44 second agent-process TTL.
The [measurement wrapper](measure.py) takes the larger of payload elapsed time and child user plus system CPU for each charge, rounded to microseconds.
It rejects new work at 150 charged seconds.
The [job wrapper](job) runs under the shared single-process slot, which sets niceness 16 and single-thread math library variables and checks system load and memory pressure before admission.
Node additionally used --single-threaded and tests used --test-concurrency=1 with no test-file worker processes.
There was no training, GPU, browser, external service job, server, new checkout, installation or second session.

[compute.jsonl](compute.jsonl) is the authoritative append-only payload ledger, including failures.
The numbers below cover actual admitted workloads.
The per-job wrapper excludes its own startup, slot waiting and the agent's time reading or preparing text.
The wall budget includes those intervals.
The clock below is an elapsed payload measurement and is not a full match throughput estimate.

| Sealed group | Conditions | Extra determinism runs | First pass CPU s | Readback and repeat CPU s |
| --- | --- | --- | --- | --- |
| validation | 1024 | 384 | 9.008631 | 9.681397 |
| broad | 1024 | 384 | 9.138999 | 9.461601 |
| return | 320 | 96 | 2.576936 | 2.627062 |
| open | 160 | 96 | 1.621784 | 1.627215 |
| Total | 2528 | 960 | 22.346350 | 23.397275 |

Each pass contains the arm paths plus a repeat, roster reversal and identity exchange for each selected active or primary fixed condition.
The independent rerun includes the same comparisons and rechecks the serialized evidence.
The total is 6,976 trajectories in the two passes, with 96 distinct physical starting draws.
The 1,086,822 player intervals count stored measurements in one pass across all conditions.
Verification and serialization, including hashing and rig assessment, are included.
No speedup relative to a game is claimed.

The first 128 admitted payloads through the expanded tests and type check used 124.344 s of measured child CPU and 129.690 s of conservative charge.
The largest observed child CPU was 9.681 s and the longest observed measured payload was 9.673 s.
The [receipt](RESULT.json) adds later packaging and verification through the recorded checkpoint.
The final ledger line accounts for writing and verifying that receipt as well.
The eight nonzero exits before the checkpoint were retained as negative tests, the initial range review and corrected diagnostic or report attempts.
The [corrections](CORRECTIONS.md) and [feedback array](feedback.json) describe the follow-up.
