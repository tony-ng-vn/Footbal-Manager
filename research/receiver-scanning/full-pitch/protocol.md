# What does one missed sighting cost on a full pitch?

Use the first recorded 11v11 minute from 95fe083, produced by engine 7000c8c at seed 20261220.
These are supplied data for inspection only.
Use the same positions, body bearings, profiles, occluders, timing, ball path and other players in both conditions.
Do not train, feed anything back to the game or infer match outcomes from a recording.

## Check before comparing

Replay the existing 20 Hz sensor separately for each observer.
Use that observer's peripheral cosine offset from the roster.
The sensor receives current positions and occluders.
It estimates velocities from previous sightings.
The public restart spot stays available.
Do not pass true ball velocity, opponent velocity, a pass recipient or future motion into an estimate.
Check all player and ball tracks against the original match observer on all 1201 frames.
Also check the original frames and events against the supplied recording.
Stop on disagreement.

## One change

Count every transition from seeing a runner to losing sight of that runner across two consecutive open-play images.
This is an offline stress test conditional on losing sight.
It deliberately selects the last image before each gap.
A live player does not know when that will happen.

On a private copy, withhold only the last update for that runner.
Keep the previous measurement if there was one, subject to the sensor's existing expiration.
Never delete a runner from the physical scene.
Process the same next image through the same sensor.
Assert that the ball and all other tracks agree.
Repeat until the observer sees the runner again, the reference track expires, a restart begins or the recording ends.

Report the fraction of gaps with no remaining estimate on the next image.
Where both estimates exist, report their ages and position errors in metres.
The error scorer alone may compare the estimates to the actual runner.
Count gaps where the missed update first makes a teammate too old for the 0.6 s cover age test or an opponent too old for the 0.8 s marking age test.
Count each gap once, including loss of the track.
Passing an age test alone never implies a run or tackle.
Show the first such case in temporal order.
Use the same procedure on the separate rebound excerpt as a check in another situation, skipping the first two seconds to warm up memory.
Do not pool it with the first minute.

This is one match, with correlated players and repeated observations.
Report descriptive counts, without treating the gaps as independent matches.
Use one low-priority CPU worker and keep the reported time separate from rendering or training.
