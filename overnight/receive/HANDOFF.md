# Phase 1 project 12. Stop after round 3

Keep the original controller.
The Mac stability stop supersedes the experiment plan.
All simulation jobs had exited before the stop.
No tests or trials were started afterward.
There were about 16.25 measured CPU seconds in the recorded jobs and about 11 minutes wall time.
Nothing was committed, published or changed in the original checkout.

The checkout is $EXPERIMENT_CHECKOUT at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The last read of coordination was 38e33b92d94c68ce96c3c90715a6892daf056bcf with no receive orders.
The file receive.patch includes the opt-in movingReception change to src/small-match/player.ts plus opening.ts, score.ts, study.ts and receive.test.ts under research/phase1/receive.
The option defaults off.
The bundle was exported from the tested round 3 files but was not independently applied or checked.
The original red test and the round 1 green result were observed.
The final variant ran the paired simulation but its test suite and type check remain unverified.

The controlled 3v3 kickoff uses a requested pass down a lane by the existing research passer, then real autonomous decisions and the real motor, rules and ball.
Only the studied runner can opt in.
The target is a passive receive at 1 m/s or faster followed by an aimed, powered strike at 1 m/s or faster within 1.25 seconds before another player touches it.
The protocol, feedback array, round patches, raw r1.json through r3.json and CPU log are here.
The original 3v0 control had no legal restart taker after an exit, so all three rivals instead start across the pitch in the alone panel.
The measured command from the checkout inside the shared limiter was `node --single-threaded --v8-pool-size=1 research/phase1/receive/study.ts 9862000 32 close,free,alone,long --rows`.
Do not rerun locally under the stop instruction.

On 9862003, home-7, angle -1, a moving receive at 1.103947 s was followed by seven holds, a standstill and a control label at 1.800 s.
Away-4 touched it at 1.838176 s before any purposeful second action.
Round 3 preserved reception memory through a requested but unspent swing.
This removed the seven holds but still did not earn a second strike in that example.
Of 128 pressured attempts with 32 distinct seeds, moving chains went from 46 to 44, 44 and 46 across rounds 1 through 3.
Round 3 rescued two and lost two, one of each per team, all on the negative approach.
The positive approach stayed 12/64 and the negative approach stayed 34/64.
Both sides stayed 23/64.
There were 124 runner contacts and 104 purposeful seconds in both arms.
Mean runner travel over 1.2 s was 2.097 versus 2.098 m.
The distant marker went from 26 to 32 (+10/-4), isolated from 40 to 44 (+6/-2) and hard overlead stayed at zero contacts in 128.
A control label alone cannot prove retention.

Round 4 was not started.
No drift correction was implemented.
No independent freeze, holdout, ordinary 3v3 or 11v11 prefix, private-input intervention or repeatability run was completed.
The private sensor estimates velocity from consecutive sightings.
The trial includes hooks to forget one prior ball observation or change ignored raw velocity, but their effects were not tested.
If resources are later authorized elsewhere, test the shortened forward reach of a turned boot and rerun the private and transfer controls before considering integration.
