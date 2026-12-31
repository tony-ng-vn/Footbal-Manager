# D3.3 handoff - shot eligibility after speed calibration

Historical experiment. See the [current integration notes](../README.md) for scope and later changes.

Keep B as the provisional shooting rule. A shot needs a predicted powered strike. Record predicted commitment expiry as a diagnostic. The evidence for excluding shots solely on that additional forecast is weaker. Neither shooting change is ready for an unconditional merge. Leave pass and carry selection as it is and revisit the shooting check after running and passing speeds settle.

## Scope and verification

Read-only main export 897f7a06416e4a4271494acacc87b3621b143987. At the subsequent main check ebde1e9c had no differences under src. No shared file edits, new receiving behavior, Arm C run, goalkeeper changes, effort options or turf changes. All 110 original source files matched the export. A and B reproduced the saved open-play plans and recorded contacts in all 24 six-minute windows. An independent count confirmed the shot decisions, strikes, passes, carries, possession changes and goals.

This is a replay of the diagnostic panel. The 12 seeds in both reference roster orders provide 144 continuous minutes per arm from kickoff. They are not a new holdout. All arms use the previous synthetic roster limits of 16, 19 and 21 m/s. The study leaves the shot lane speed estimate, private observations, player movement, swing, ball and collision laws unchanged.

- A uses the previous outfielder reach heuristic at predicted shot contact. This is the experimental baseline on the current engine.
- B additionally removes individual shot candidates without a predicted powered strike in the 1.5 s private forecast. Other aims remain eligible.
- D adds both existing commitment conditions to B for shots only. Check whether the observed ball would move more than 70 cm from the original point, or the plan would expire at a decision tick up to and including the predicted contact tick. Respect the first-swing extension. This changes ranking eligibility, never the live commitment clock. Ordinary pass, carry and keeper choices remain available, with unchanged scoring.

## Continuous results

| Measure | A | B | D |
|---|---:|---:|---:|
| Shot decisions | 32 | 26 | 15 |
| Never requested a swing | 17 | 8 | 2 |
| Requested but no matching strike | 4 | 3 | 2 |
| Aborted | 21 (65.6%) | 11 (42.3%) | 4 (26.7%) |
| Shot strikes | 11 | 15 | 11 |
| Goal-bound in isolated flight | 8 | 9 | 8 |
| Goal-bound blocks by defenders | 2 | 3 | 3 |
| First keeper contact, any shot path | 3 | 4 | 3 |
| Clean goal-bound tests reaching keeper or goal | 4 | 4 | 3 |
| Goals immediately following a shot | 2 | 1 | 1 |
| All goal crossings | 3 | 1 | 1 |
| Clean passes / powered open-play passes | 1100/1622 | 1082/1609 | 1093/1622 |
| Clean carries / powered open-play carries | 3288/3970 | 3336/4033 | 3351/4032 |
| Changes of established possession | 719 | 760 | 748 |
| Changes ending spells without a team strike | 88 | 93 | 91 |

Of B's eleven aborts, seven exceeded the forecast displacement limit, one expired on time, and three cleared both tests. All 15 actual B strikes cleared both checks. The eight flagged decisions produced zero matching strikes. Nevertheless eliminating those decisions changed later approaches and reduced total shots. D's four remaining aborts all occurred when the shooting side did not have last established possession. Two were under pressure measured as an opposing outfielder within 3 m of the ball. A private forecast cannot guarantee contact.

The incremental rule changed records in just four fixtures. The single time-only first veto (2668101-0) selected a different shot that also failed. Three drift-driven fixtures account for all seven fewer aborts and all four fewer shots. The B to D change in shot count was -1 in 2668103-0, -2 in 2668106-0 and -1 in 2668111-1. The other nine seed groups tied. Resampling 12 paired seeds with both orders kept together gives descriptive 95% ranges of -16 to 0 for the abort delta, -9 to 0 for actual shots and -34 to 0 for possession changes. Do not extrapolate a scoring advantage or reliable turnover reduction.

## Same-start possession replays

Possessions begin on restart or established control and continue through loose balls and retries until opposing control, stoppage or goal. Only the attacking side changes in a branch. These counts overlap continuous play. The two sets of starts are different and cannot be pooled. No truncated possessions. Every changed start passed an original-arm restoration check.

| Starts | Arm | Shot decisions | Aborts | Matched strikes | All shot strikes | Keeper contacts |
|---|---|---:|---:|---:|---:|---:|
| 809 from A | A | 12 | 7 | 5 | 7 | 3 |
| 809 from A | B | 7 | 2 | 5 | 7 | 3 |
| 809 from A | D | 4 | 0 | 4 | 6 | 3 |
| 846 from B | B | 9 | 3 | 6 | 10 | 4 |
| 846 from B | D | 4 | 0 | 4 | 8 | 4 |

The difference between matched and all strikes comes from decisions made before the possession began. B removed five aborts without reducing actual strikes on the A starts. D changed just two attacking possessions on the B starts. Each lost a later strike.

- In 2668103-0 at 127.60 s, B tried twice while the forecast drifted, then selected a valid shot that a defender blocked. D led to a carry and the defender passed the ball away.
- In 2668111-1 at 280.25 s, B abandoned one early plan, then struck toward the frame with a defender intervening. D carried instead. This branch starts on B's path. Continuous D had already diverged earlier.

Both lost shots were contested. Losing them does not establish that D is worse at scoring. It does explain why fewer recorded aborts alone are insufficient to justify another veto.

## Four fixtures behind the 41 additional changes

Times refer to the first B veto relative to A. Both teams use each rule in continuous play. Changes require the other side to establish control. A deflection or a restart alone is insufficient.

| Fixture | First B veto | A / B / D changes | What happened |
|---|---|---|---|
| 2668105-0 | 215.90 s | 20 / 31 / 31 | Away 9 switched to carry while the opposition had the last possession. Both initially saw the same pass to the home keeper. B's keeper carried next and A's passed. A later goal disappeared. |
| 2668106-0 | 82.90 s | 27 / 33 / 22 | Home 9 chose another shot aim. The later valid swing struck the frame instead of the defensive touches that produced A's goal. D diverged earlier at 82.55 s and produced a contested loose ball. |
| 2668111-0 | 102.50 s | 23 / 41 / 41 | Away 8 switched to a pass. The home team passed and took control about 2.4 s later in both paths. B and D then accumulated many more short spells. Neither team shot in any arm. |
| 2668111-1 | 145.75 s | 21 / 27 / 26 | Home 9 switched to a carry. The first keeper touch, carry and reception were identical. D diverged at 144.95 s and produced a shot soon after. |

For B versus A, neither arm changed established possession in the first two seconds after the first veto in these four fixtures. The net difference was +2 within ten seconds, +9 within thirty seconds and +32 after thirty seconds. Net extra changes by length of the spell that ended were +11 at up to two seconds, +14 over two through five, +11 over five through ten, and +5 over ten. Only five of the net 41 arose in spells without a team strike. Most of the increase involved teams playing the ball and losing it again later. This is a real continuous-match side effect. It is weak evidence for immediate hesitation. Three first vetoes came from the side without last established possession. Attacking-only branches therefore miss much of the effect.

D reduced the increase from 41 to 29, with 11 of the 12 fewer changes coming from 2668106-0. The two largest increases remained untouched. No player should receive an extra turnover penalty on this evidence.

## Did B filter out A goals?

No scoring strike was directly vetoed. Two real goals disappeared downstream, and the distinction matters.

1. In 2668105-0, the unresolved shot at 215.90 s belonged to away 9. Away 7's eventual scoring strike at 228.963 s cleared both tests. The ball crossed at 229.972 s. B and D had taken a different route well before that strike.
2. In 2668106-0, the defending keeper carried at 82.526 s. A recorded defender and keeper touches before the ball crossed at 83.858 s. There was no scoring shot to exclude. B changed an earlier aim, then the valid choice at 83.40 s actually struck at 83.537 s and hit the frame. D also lost the crossing. This was an indirect effect within the same chance.
3. In 2668108-1, home 9 struck at 291.829 s and scored at 292.376 s in all arms.

## Measurement and reproduction

A shot abort means no physical shooting strike by the same actor and decision tick. Actual shot totals use the full physical event stream. Goal-bound blocks require an isolated goal crossing absent later contacts and a first opposing outfielder intervention. Clean tests additionally require an uninterrupted release before keeper or goal. Clean passing and carrying require the intended receiver or carrier to control or strike within four seconds without an intervening other touch, tie, frame or stoppage. Outcomes follow the last in-window decisions for four seconds. Paired spells continue through their natural end. Blank event fields mean absent. Continuous clean-delivery and timing breakdowns are not scored in the possession-only rows.
