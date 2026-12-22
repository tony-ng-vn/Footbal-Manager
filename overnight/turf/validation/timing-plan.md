# Timing sensitivity check

Question: do any discrete labels move outside the two waits already inspected?
Use new development openings 9860064 through 9860127 with the published defender sampler, then 9860128 through 9860191 with longer passes and unseen 2, 6, 10 or 14 tick defender durations.
Use every one of the eleven decision waits in src/timing-traces.ts and the expired branch.
Pair only like-for-like actions on the same start.
Count any flips individually in both directions and by unique seed.
Verify scanTimings and the single-process compareApproaches path used in simulation-engine/batch.ts agree on the same inputs.
The baseline is the exact original and the candidate is frozen.
No refitting or selection.
Limit to 128 openings, two versions, one worker and 12 CPU seconds for this check.
A single changed label disproves universal binary compatibility.
A changed sighting before a kick or disagreement between the two callers is a blocker.
