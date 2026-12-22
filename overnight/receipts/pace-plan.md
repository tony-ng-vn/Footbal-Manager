# How should a free runner use the next second?

This question followed the unsuccessful turn damping and the observation that players can reach a support target and still immediately turn around.
The audit already selected the 3 to under 5 m/s band on both segments.
Do not use that second speed condition as the only test.
Someone who walked or stopped may have occupied useful space.
Calculate on previously observed reference data, for diagnosis and development only.

1. Reproduce the original counts with 1 Hz trajectories, 3 m isolation from other outfielders and 5 m from the ball on all three samples.
   Compare against the six game seeds and the two anonymous [Metrica Sports matches](https://github.com/metrica-sports/sample-data) used for the audit.
   Use the same origin, 105 by 68 m dimensions, missing sample mask and no crossing of periods or gaps.
   The first tracking player on each team is treated as the goalkeeper.
   Keep a speed ceiling of 10 m in one second for the first pace diagnosis and show excluded anomalies.
   Check the untrimmed audit separately.
2. Keep 3 to under 5 m/s on entry, then remove all speed requirements for the exit.
   Split by longitudinal projection over the second segment.
   Count moving forward at least 1 m, returning at least 1 m and an intermediate group split into travelling under 1 m versus moving across.
   Compare with near-ball movements and a stricter off-ball condition of over 12 m rather than 5 m, all other thresholds identical.
   Show the full entrance mix alongside the return rate so a reduction in moderate movement cannot buy a pass.
3. Retain both sides and same-seed starts when testing reversed ends.
   Check even and odd windows separately to avoid counting dense clusters as independent.
   Test a different initial speed and a more distant teammate threshold.
   Do not prescribe a rate to the player.
   Results can motivate a follow-up on how pace is requested, turning or braking but cannot tell what a real player saw or intended.
4. Keep one CPU slot below 20 seconds, no duplicate tracking downloads or unsaved raw trajectories.
   No changes to any checkout or historical input.
   A new controller should pass an independent test of decisive response to a genuine turnover before we trust any apparent change in free movement.

## Further challenge after seeing 5,809 returns in the simulation and two in the reference

The data providers may smooth motion differently.
Test the strongest plausible objection by applying an intentionally severe smoothing operation on the simulator alone, then on both.
Use one or two passes of the centred quarter-half-quarter transform on one-second samples with uninterrupted time and period.
Two passes mix a window of five seconds.
For each width, use identical valid support in the filtered and unfiltered arm and leave ball positions untouched.
Count original entrants whose backward motion is still visible in filtered paths as well as newly eligible entries on those paths.
Use the original isolation mask in both arms to avoid allowing extra defenders.
Test a separate two-second leg criterion to see if the difference disappears when players take longer to change direction.
Keep each per-player observation one second apart within the leg.
Require the same contact-free geometric screen on each sample in the middle five positions, and use mean 3 to under 5 m/s on entry and a return of at least 1 m/s over the next two seconds.
Do not call this tracking correction or insert any smoothing into gameplay.
If these sensitivity checks collapse the discrepancy, weaken the comparison and keep only the directly verified examples.
