# Queue accounting

narrow.log records a 33 s expiry waiting for admission, with zero experiment time and no report.
alternate.log records another expiry 1.25 s into a previously queued command, which was charged and later completed separately.
Neither was a pressure rejection.
The local guard is unchanged.
The outer agent-process deadline now allows 180 s including queue wait, within PLAN.md's 600 s.
The admitted job still has its original 29 s maximum from timed.py, below the 33 s assignment cap.
No parallel jobs or polling loops are used.
