# Keep ordinary receiving

The extra approach check preserved all 51 original named first receptions in 76 fresh open-play feeds.
It made four genuine moving first strikes but no qualifying onward pass.
The prior controller made one.
Against the reference opponent, positive requests fell from eleven to five and losses rose from eleven ordinary to fourteen.
The minimum coverage and safety tests both failed.
**Stop here and do not integrate.**

## What changed

The optional 62-line [decision]($EXPERIMENT_CHECKOUT/research/phase1/redirect/approach/cover.ts) reuses the prior private pass choice.
The player keeps the ordinary receiving orientation until asking for power.
Before each changed request he estimates where his single boot would go if he went back to the current normal receiving command after 50 or 100 ms.
He uses his own observed roll and a copy of himself in the unmodified motor with default gait.
If either path misses the contact disc he declines or withdraws.
No new sight, hidden gait, intended recipient, true ball velocity or future contact is provided.
A withdrawal cannot reset momentum or a loaded leg.

The paired trial assigns the earliest private offer by any player during the incoming flight.
Of 29 offers, 21 were the intended player, four a different teammate and four an opponent.
The ordinary game, earlier controller, revised controller and its zero-power counterpart use exactly the same original feeds.
All 21 other players' requests must agree through the first changed decision.
Every later decision is free.
The old comparison here uses this new assignment, so its numbers differ from the earlier nominee-only study.
This remains an offline one-player experiment.

## What the first ball concealed

| Fresh feeds under both opponents | Ordinary | Prior | Revised | Zero power |
| --- | ---: | ---: | ---: | ---: |
| Positive requests for the option | 0 | 13 | 6 | 0 |
| First receipts | 51 | 52 | 51 | 51 |
| Individual original receipts dropped | 0 | 1 | 0 | 0 |
| Moving first strikes | 0 | 6 | 4 | 0 |
| Strict third player acted next | 0 | 1 | 0 | 0 |
| Uninterrupted team next plays after receipt | 36 | 33 | 32 | 32 |
| Next opponent action or award | 22 | 19 | 23 | 26 |
| New losses / prevented losses | 0 / 0 | 3 / 6 | 3 / 2 | 5 / 1 |
| Unresolved | 1 | 2 | 3 | 1 |

The revised controller changed 22 decisions and withdrew 18 times.
All three new losses followed withdrawals, two before requesting any power.
The lower away line had nine losses against eleven ordinary, but no strict gain.
An actual 155-degree pass to a third player who carried next was outside the locked angle definition.
It occurred under both prior and revised control.
The one saved reception was a slow 2.87 m/s arrival with the actual passer as the contemplated outlet.
It is evidence for preserving a touch only.

[Results and actor counts](RESULTS.md) include the nominees, dropouts, denominator changes and separate opponents.
[Every original feed](pilot.csv), [paired summaries](pilot.json) and [the independent tally](audit.json) retain the seven-second follow-up from each release.
[The case notes](CASES.md) and [exact replay index](replays.json) include the first fresh loss, the inspected gain, the saved reception and the fresh pass given up.
The gain is explicitly inspected development because the new option had no fresh qualifying redirect.
The four earlier full animation recordings were untouched.

## Cause and next decision

At the inspected loss on 9880407, a change that left every body and boot identical for one observation changed the next gaze by 40 degrees.
Away-6 saw the outlet but no longer had a current sight of home-10.
The next ordinary target shifted by 1.568 m.
A later turn and step in the same passage shifted the boot 22.55 mm on the first substep and lost the ball.
Neither component alone reproduced that miss.
[The matched development tests](DEVELOPMENT.md) separate the actions, gaze, turn, step and power.

On fresh 9889006 the revision let home-6 reach the ball on a receive command but it left at 5.26 m/s to away-8.
The empty-power branch did exactly the same thing.
Keeping contact alone cannot guarantee that a player can make the next play.
Before spending new starts, test on the recorded withdrawals whether the same approach retains sight of the closest challenger and leaves the receiver able to reach the passive rebound first.
Use the foregone home-6 to home-3 pass as a positive check against blanket refusal.

## Evidence and boundaries

[Source review](SOURCES.md), [initial rule](START.md), [feedback history](feedback.json), [frozen procedure](FREEZE.md) and [source hashes](frozen.sha256) record the decisions.
The pilot used 9889000-9889007 under both opponents, 25 seconds for releases and seven more for follow-up.
Both [pilot A](pilot-a.json) and [pilot B](pilot-b.json) reproduced [byte for byte](repeat.txt).
Two controls [without instrumentation](native.txt) matched.
All five development examples [reproduced without the old archive](portable.txt).
The registered coverage stop left the rest of 9889000-9889999 unused here.
There is no independent confirmation or season-level inference.

The local branch is `t3/football-27-prepare-the-next-pass-while` at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
Worktree `$EXPERIMENT_CHECKOUT` contains the optional source, trials, tests and reports under `research/phase1/redirect/approach`.
[Full patch](full.patch) applies to that original base and [increment](increment.patch) applies after the original research patch.
[Patch checks](patch-check.txt) proved the two resulting trees and all source bytes identical, using an isolated index and object directory.
[Reproduction](REPRODUCE.md) gives the commands.
[All 56 focused tests](tests.tap) and [strict TypeScript](typecheck.txt) passed.
No gameplay imports, rules, physics, motor limits, installed dependencies or unrelated work changed.
No publication, browser, GPU, full shipping suite or long match.
The [shared low-priority job ledger](cpu.jsonl) charged 121.85 of 185 CPU seconds through the [final checks](final-check.txt).
The largest measured job charged 17.02 seconds rounded up.
Each job used the shared limiter with a 38-second outer cap.
The charge takes the greater of reported child CPU and elapsed time inside the limiter, excluding admission queues and wrapper startup.
Two repeat jobs reported only shell overhead in their CPU field and were charged their full elapsed times.
The phase ran from 10:22:04 to about 10:58 UTC on 2026-12-22, within the 93-minute limit.
The read-only coordination head stayed at `38e33b92d94c68ce96c3c90715a6892daf056bcf`.
