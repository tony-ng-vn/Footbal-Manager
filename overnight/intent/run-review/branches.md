# Checks fixed after the initial diagnosis and before the first revision

The primary matched example is 2204 away-8 in ticks 840 to 880.
At tick 847 its previous offer expired while the current lane looked clear.
Check for at least one sample at no more than 1 m/s within 2 m of the old offer, with a usable sight and lane, and no 135 degree return of at least 1 m.
Also require a 3 to under 5 m approach to prevent a slower approach from winning this check.
A usable sample has a supporting request, ball age at most 0.45 s, distance from 5 to 27 m, observed neighbour clearance of at least 2 m (distance plus twice track age) and the game's projected pass danger below 0.5.
These are study probes, not controller inputs or proof a passer would choose that lane.

Check 2202 home-5 at tick 624 for a still-risky old lane and a request leaving it by more than 2 m.
In 2201 home-6 require the same opposing control, a positive contribution toward the moving ball, no more than 0.20 s delay and a defensive request within two decisions of a clear private cue.
The cue requires fresh sightings of ball and winner within 0.9 m of each other and an advantage over the nearest remembered teammate exceeding 0.1 m.
A change already under way counts if the defensive job continues at the cue.
The loss is detected offline.
Also preserve the 2201 stale, pass and renewal cases and the unsettled 83167 control.
No requirement assumes all turns were errors.

On selection and on each later opponent choose the first stock arrival and first stock cancellation for each independent seed in its first listed orientation.
Start the intervention after the initial request, keeping that request fixed.
For each opening, take the first at-risk turnover with one second of prior samples, even a censored one.
Start one second before its recorded tick.
If the winner, event time or runner changes, report it separately.
Use a new ordinary first-period run per intervention, warming both policies on the same sights and comparing the entire observable prefix and first private view.
Count paired arrivals and losses and use the unmodified motor for every intervention.
