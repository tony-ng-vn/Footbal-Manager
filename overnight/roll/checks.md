# Local verification and failed attempts

Run commands at the assigned checkout root.
The shared limiter is slot.py in the parent of this folder.
The job log records the actual arguments and statuses.
Node v24.13.0 ran under --single-threaded.
The first failing tests used separate serial test processes.
Later ones also used --test-isolation=none.
No browser, GPU, dependency writes, branch changes or commits were needed.

- [Initial failure](red-first.txt) and [revised failure](red.txt) were both saved before the source edit.
  The first draft over-specified the exact half-speed for the second sign.
  [The original-code probe](stock.json) shows why the old and new formulas can both differ from that exact decimal.
  [The final regression](red-final.txt) includes the added slow-motion input and still fails on the original source loaded in memory.
- [The first 21 checks](green.txt) and [57 focused tests](focused.txt) passed.
  The latter include full-player, small-player, small-gaze, small-engine, small-frame, eleven-keeper and eleven-feedback.
  The scoped TypeScript command exited zero with no output.
  It used the existing TypeScript installation read-only and the project's strict settings on the changed pair.
  The full-match suite is the lead's responsibility.
- [The failed sensor assumption](memory-first.txt) is retained with the corrected negative case in [the boundary probe](boundaries.json).
  The first combined historical replay exhausted its 22 second lease with no completion row.
  The two smaller runs succeeded.
  The first paired historical pilot needed a no-op callback in the measurement harness.
  It stopped before playing the opening.
  The replacement reproduced both development stream hashes and the exact private input.
- The first attempted study freeze received no slot before the 22 second deadline.
  No experiment ran on that attempt.
  The fresh data directory was empty at freeze.

The first timer recorded resource.getrusage for the child and metering process.
A shell with subprocesses can under-report CPU.
The conservative charge takes the larger of job wall time and metered CPU plus 0.10 seconds per job.
It also reserves 22 seconds for the interrupted historical command.
Unadmitted jobs after the start log was installed have no experiment time.
All experiment jobs were limited to 22 seconds including the queue.
Reading files, manual writing and process startup are outside this measurement.
The difference between the 78 second conservative ceiling and the 85 second allowance protects overhead.

The second primary batch initially ran out of queue time, then completed unchanged.
A later supplemental intervention was declined before starting because of the short time left on its lease.
The next admitted run completed.
All of those attempts have entries in jobs.jsonl.
The two source-specific native replay checks in clean.mjs used no dynamic decision or measurement wrappers.
Only the original arm loaded the exact original sight file via a source hook.
The second comparison added a callback which counted observations.
The default match in the frozen source ran without any hook during the clean corrected probe.
The first new diagnostic row was recomputed separately and matched byte for byte.
The final ordinary scoped test set contained 57 passing tests with no skips.
The 21 earlier tests overlap it.
