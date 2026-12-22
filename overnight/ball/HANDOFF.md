# Team 5 ball handoff

Keep the prototype for review only.
The user stopped local computation because the Mac has been crashing.
No active Team 5 job remained on the process check.
Do not run further jobs on this machine.

The uncommitted ball.patch targets fa0d8af952a83b95c6d4e3617247448be6d6aa90.
It contains the solver, a one-line ankle yield guard for top contact, nine tests and two research scripts.
There are no motor, AI or turf edits.
Use round7.diff as the earlier solver-only comparison and round9.diff as the version with top support.
These are alternative snapshots, not cumulative patches.

## Existing evidence

F17-before.txt, F19-before.txt, A-before.txt and stock.json record the original failures.
The audit inputs came from ~/Downloads/Football-audit-fa0d8af.
The full command, source, feedback and decision for each prototype are in feedback.json.
Rounds 1 through 9 and 4b were measured.
Using only boot travel erased standing kicks and failed 11 of 18 checks.
The retained rule uses the stronger closing component once, checks the integrated ball path and the existing boot dimensions, and resolves a separate vertical normal over the boot footprint.
An earlier top response made 22 contacts in 0.2 s on a centered -1 m/s drop.
Support reduced that to two separated bounces in r9-drop.json.
Support uses endpoint checks and does not model a rolling edge.

The recorded command node research/phase1/ball/replay.mjs produced r9-anchors-pinned.json.
On identical saved inputs, 83167 tick 221 substep 5 and 2201 tick 213 substep 2 changed from zero to one passive touch each, at fractions 0.826478733 and 0.499156927.
Each agreed with disabling the weak swing.
The glancing drop at 0.124 m changed from no contact to contact at 0.003925425 s.
The earlier dev run of node research/phase1/ball/replay.mjs dev covered 1536 controls with 1099 expected contacts and 437 misses, with no missed or extra contacts, mirror failures or split losses.
The original 2880 substeps retained all 31 touching substeps and gained four across two incidents in r9-bench.json.
The latter two runs predate the final baseline ankle pin in the observer.

Autonomous 12 s runs diverged before the target ticks.
Events changed from 34 to 54 and 18 to 16.
For 83167 the peak rose from 15 to 27 impacts per 100 ms between home-10 and away-8.
No duplicate at the same player and instant was observed in the substep check.
Investigate that burst before promotion.
Powered swing speed still differs from measured boot travel by up to 10.44 m/s.
The turf comparison was interrupted and remains unverified.

TypeScript passed and node --test --test-concurrency=1 tests/*.test.ts passed 229/229 before the stop, recorded in types.txt and suite.txt.
The pressure.sh runs in pressure-summary.txt showed unchanged categorical outcomes across 36 rolling and 24 moving starts, including mirrored controls.
These checks do not establish improved play.

## Incomplete work

The post-change audit A and F17 reruns did not complete.
The empty turf.txt is an interrupted output.
No held-out run, final benchmark repeat, clean archive patch application, cross-version check or full match was performed.
The patch was assembled after the stop and has not been independently applied or tested.
Preserve the untouched holdout and inspect the burst and powered-foot discrepancy on an authorized separate machine before considering integration.
