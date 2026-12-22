# Resource log

All studies use the shared low priority CPU lock after a process check.
The outer 33 s watchdog counts time waiting for the lock.
The first two prefix reservations ran out of safe headroom while queued and exited without starting Node or consuming a simulation attempt.
The smoke and instrument loading checks passed.
The machine did not reject either check for memory pressure.
The prefix uses the same clock and both coach memories across halftime.

A third reservation timed out in the queue with no admitted payload.
Subsequent reservations use an outer waiting watchdog and a separate 32 s job watchdog inside slot.py.
Each admitted computation has a measured 31 s ceiling.
Both use agent-process and there is only one payload.
The queue estimate includes launcher overhead and integer-second rounding of up to 1 s.
No guard was bypassed and no other job was stopped.

An early comparison stopped before loading a match because a static import of sight.ts bypassed the observation hooks.
The loader correctly rejected seven of eight instruments.
Importing the forecast after registration fixed the measurement without altering the source engine.
