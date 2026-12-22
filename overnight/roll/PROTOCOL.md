# Stopping the private roll at its own endpoint

Recorded before running the development probes, 2026-12-22 at 11:00 UTC.
The base is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The one candidate change is to return zero velocity for queries at or beyond the existing private stop (hypot(vx,vy) / 1.5).
Keep the old position calculation in all queries and the full pre-stop calculation.
Do not change the motor, physical ball, 150 ms sampling, comparison, roster ordering, or controller.
The selection criterion is exact rest for finite ordinary velocities in both directions, with matching positions and no earlier stop, plus reproduction of the change in a real private comparison and a small synthetic one.
A disagreement, a changed moving result, or a new unjustified reaction is grounds to withhold or qualify the patch.
Numerical correctness and football advantage are separate questions.

1. Use the five extracted views at 9877005 as one development event.
   Check source and receipt digests, positions, residual signs, arrival estimates, decisions and the identifier tie separately.
   Run the supplied race replay on the clean original.
   Save a failing regression, then retest unchanged expectations.
2. Challenge the fix with both signs, non-axis velocity, the adjacent representable times on each side, tiny legitimate motion, no movement, chained forecasts, hidden observations, pursuit and intercepts near the exit and contact boundaries.
   Probe whether changing the fraction for distance too would move a forecast.
3. Reconstruct the held private witness in the actual swapped-plan game from the hashed separate line patch in memory.
   Check unmodified hashes and a repeat, shift one output only, hold positions fixed and isolate sensor and pursuit.
   Keep other failures and later contact ordering visible.
4. Freeze the candidate and final measurement design before looking at independent unperturbed opening results.
   Sample within the exclusive 9896000-9896999 reservation with both kickoff sides, original fixtures, changed roles, plans exchanged and ends reversed.
   Count events grouped by actual contact interval as well as individual observers and ticks, using the base flight and identical private input for direct effects.
   Check wasted or missed responses, waits and ordered subsequent contacts separately.
   No selection or tuning on final data.
   Require repeated zero-change controls and clean stream comparisons.
   Describe consequences only after any prior state split.
   Specify the exact counts and CPU fallback before sampling fresh seeds, using only development run cost.

The owner has 85 CPU seconds including checks, individual jobs at most 22 seconds via agent-process and the single shared slot, with a conservative metered ceiling of 78 seconds plus a reserve for startup.
Use one thread, no browser or installs, and end by 12:08 UTC (start 10:58:57 UTC plus 70 min).
The old pass-time study measured a different forecast and the perception study modified sight inference.
Neither is part of this change.
Read-only remote coordination matched 38e33b92d94c68ce96c3c90715a6892daf056bcf.
The four prior perception orders have done receipts.
The overnight reservation and research notes show no overlapping seed assignment.
