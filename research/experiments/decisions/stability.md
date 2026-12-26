# C4.1. Does a predictable roll interrupt play?

## Protocol before capture

Pin main at fffb848a24746b03745b3b153a26024e5aefe2d6. Use seeds 2519401 to
2519412 in both team orders. Keep the reference opening side by seed.
Use 180 seconds of natural 11v11 play per opening. Keep both orders together
when assessing consistency. Branches diverge after decisions change. Compare
whole openings, never pair individual passes after divergence.

Compare the live displacement test with the same 70 cm threshold applied to
distance from roll(initial private ball, elapsed time) for open-play kicks.
Keep restarts, the live velocity estimate including its zeros, scoring, expiry,
rechecks, recovery and motor unchanged. No C2 patch. Track both distances on
each eligible tick. Count expiry first. Separate predictable travel, deviations
and cases where only the forecast would cancel. Log alerts, re-aims and fresh
choices. Check the ordinary instrumented stream against untouched main.

Count open-play pass plans separately from strikes aimed at a named player.
Report the first control or strike after release, including opponent first,
self, teammate, stoppage or unresolved. Count clean deliveries separately.
Do not award a completion for a request. Exclude restarts from plan and
strike counts. Include lost or abandoned plans. Use the actual contact
sequence, with no second cutoff beyond the end of the opening.

A repeat is another powered carry by the same player before a different
player touches the ball, a different strike or a stoppage. Ignore own soft
contacts and control. Count each extra strike, chains and longest runs.
Separate repeats without a new ranking from fresh choices. Count no forward
gain when the second strike is level with or behind the previous one in
attack coordinates. Report both orders, how many openings worsened and
rates per carry strike. A long chain must not count as one harmless repeat.

## Decision rule

For advancement require fewer predictable cancellations and more executed
targeted passes. Do not ship if repeat count or rate, no-gain repeats, or
opponent-first pass rate rise, or if gains hide recurring regressions across
seeds. Inspect same-plan repeats, clean deliveries, cases of missed disruption
and execution cost before any rollout. This is a screening sample. A favorable
result still requires a fresh confirmation, a keeper check and a separate
performance check. No training or changes to shipped play.
