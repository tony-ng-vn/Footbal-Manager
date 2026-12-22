# Team 4 perception

Local research only, completed 2026-12-22 05:14 to 05:38 UTC.
All five measured rounds, independent validation, patch replay and the project tests finished before the Mac stop request.
No owned jobs remained active.
Do not run further local work under the stop request.

The worktree is $EXPERIMENT_CHECKOUT at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The perception role checked coordination at 38e33b92d94c68ce96c3c90715a6892daf056bcf with no unanswered perception orders.
The verified [patch](perception.patch) adds only research/phase1/perception, including the reader, probes, six tests, README and protocol.
There are no gameplay, brain, decision or motor edits, commits or pushes.
The sensor adapter uses Node's experimental module mock to feed a private belief to the unchanged squad brain.

Keep the prototype experimental.
It retains the old ball velocity for one unexpected image unless a felt touch or a visible or remembered runner could explain it.
If the next position returns to the old line it measures across the two reliable points.
The [five rounds](feedback.json) tested averaging, confirmation, immediate response near a boot, retaining both trajectories and finally reachable positions from a private last sighting.
Averaging spread the error across images and unconditional confirmation slowed genuine turns.

The [audit](evidence/development.json) reproduced both failures.
At 2201 tick 252 withholding home-5 changed home-10's next recipient from home-5 at 14.174441 s to away-8 at 14.235566 s with both readers.
At 83167 tick 200 a single +0.20 m ball y error moved home-4's target 7.900 m originally and 0.025 m with the reader.
Body separation at 500 ms fell from 0.624 to 0.004 m, but away-8 still switched from chase to press.

The first harness stopped on a real coaching change at 9859102 tick 280.
The correction followed native public coaching updates, left the reader frozen and treated 9859100-9859131 as diagnostic.
The [fresh group](evidence/validation.json) used 9859200-9859231 with reversed sides.
Mean controlled 250 ms forecast error under noise fell from 0.6514 to 0.0660 m.
Genuine turns without a visible cause cost 50 ms, or 100 ms through one missed image, with mean errors rising from 0.0258 to 0.3200 m and 0.0307 to 0.6761 m respectively.
A visible or newly hidden plausible challenger preserved immediate response.

Under injected noise the three-player drill gained five first touches and lost zero, from 20/32 to 25/32.
On 9859206 home-9 beat away-4 at tick 16 substep 3 fraction 0.148582 instead of away-4 arriving first at substep 4 fraction 0.695484.
In 15 eligible 11v11 receptions out of 16 openings both readers obtained 13 first touches, with two action differences versus zero over five images and mean 500 ms body drift falling from 0.1094 to 0.0275 m.
The groups overlap and first touch does not imply retention.
On 9859209 away-6 supported at tick 94 and received at tick 121 while the defender closed.

The [metrics](metrics.json) show no private belief or request differences in 28248 separate pairs each for raw ball and runner velocities, 15610 rear-player shifts and 4443 hidden-ball shifts.
Mean teammate error was 0.0163 m on 4748 newly hidden sightings, 0.1133 m before 2554 short returns and 0.7963 m before 1560 longer returns.
The four clean validation openings had no qualifying physical turn.
A [separate check](evidence/supplement.json) on 9859300-9859307 found immediate response in 45 views of only three physical deflections.
There were 17 worse and zero better clean forecasts among 15406 matched views.
The [loss replay](evidence/losses.json) locates 16 at a bounce on 9859200 tick 181 and one after a strike on 9859203 tick 184.
On 9859200 away-6 changed three clean requests and struck at 10.089573 s instead of 10.102935 s in a played branch.
Before integration, test bounced and screened passes on fresh starts with the same physical feedback.
The game normally has exact visible coordinates, so these injected-noise gains do not establish a gameplay advantage.

Node 26.15.0 passed 226 tests and strict TypeScript.
A fresh source export accepted the patch and reproduced all five rounds, validation, metrics and loss cases.
Validation SHA-256 was df8940079155e12f3869160494b044baf472a7f501d34596642b4ca1fdc64818.
The reproduction commands are recorded in the patch README and [protocol](PROTOCOL.md).
The main command was `node --experimental-test-module-mocks research/phase1/perception/probe.mjs validate`.
No default integration, browser or full-season tests were attempted.
