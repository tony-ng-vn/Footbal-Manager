# Keep the current receiver

**The player can already carry a moving ball into a second deliberate touch.**
The tested change to the first choice after contact produced zero extra useful runs or escapes in all three withheld settings.
Valid continuations fell from 13 to 12 in 69 reference receptions, 17 to 16 in 74 with ends reversed and 12 to 9 in 63 with plans exchanged.
New danger appeared in two, three and two pairs respectively.
The same starts recur across settings.
Keep them separate.

Start with [the actual plays](PLAYS.md), [two short decision records](decisions.csv) and [every changed reference case](held-base-changes.csv).
The experimental build is [a local research patch](gather.patch).
The game default, engine, earlier reception, first physical response, laws and motor are unchanged.

## What worked and what failed

With ends reversed, Home 11 in 9892502 event 33 saw a rival 4.65 m away and needed just 5.5 degrees of body rotation for the selected exit.
He struck at +0.220 and +1.388 s, moved 2.54 m with the ball moving 2.20 m, never separated by more than 1.10 m, and retained it.
Both versions did this.
The player started the first new instruction at just 0.53 m/s.
A low entry speed can still lead to a useful carry.

The [lead's exit study](../receipts/turn-notes.md) prompted a separate [recount](exit-stock.json) after the choices were fixed.
Among 98 original passages without early interruption, 85 asked to get behind the ball for a carry.
Of those, 79 circled and 82 initially targeted a point back along the proposed exit line.
The median body turn to that exit was 117.6 degrees.
Measured retrospectively against that same later direction it was already 116.2 degrees twelve decisions before the contact decision.
This observation supplied no direction to the player.
The player is often trying to get his foot around the ball in order to play in a different direction.
Simply asking him to move farther can remove the setup for that strike.

The clearest loss is [9892512 event 3](case-via-9892512-base-3.json.gz).
Home 6 wanted to turn 94.6 degrees for a carry, which placed his waypoint 0.74 m back along the intended exit.
He later found Home 10.
The test instead picked an existing pass only 7.1 degrees from his facing.
It reached Home 4 quickly and was controlled.
Away 8 intercepted the next pass and controlled at +2.468 s.
The lost stationary turn repeated with reversed ends.

In [9892516 event 56](case-via-9892516-base-56.json.gz) a later pass to Away 7 really did save possession.
The changed first aim was a carry that was never struck.
In the only other gained valid action, [9892500 with exchanged plans](case-via-9892500-swap-62.json.gz), Home 2 also reconsidered before striking.
In these two cases the first requested body target, facing and swing remained identical for 50 and 250 ms respectively at recorded precision.
A changed intention can precede actual movement by multiple frames.
Neither gain demonstrates success of the initially selected strike.

## What was tested

The [protocol](protocol.md) fixes the outcomes.
The [decision record](decision-test.md) explains each revision.
The [round log](feedback.json) and [corrections](CORRECTIONS.md) retain failures.
The final [freeze](freeze.md) and [manifest](locked.json) preceded every withheld opening.
No validation data were used to choose the policy.

- Rechecked the six original streams, 128 passive contacts and 127 complete windows against the earlier hashes.
  Of 128, 99 were already below 2 m/s at the decision governing receipt.
  There were 94 first holds and zero spent legs at that point.
  For holds the first measured speed and the next frame's actual travel rate had different medians of 3.70 and 0.70 m/s.
  These are different time windows.
  The existing 18 hold-bypass pairs were read only.
  Eleven changed, ten back to receive, with no joint run gained or lost.
  The original blocked pass by Away 6 in 83167 met the next powered strike just 8.015 ms later.
  See [the archive checks](history.json).
- In the 98 quieter passages, 766 of the 1,221 carry preparations circled and 455 lined up on the direct path.
  A drop over 0.05 m/s in the next frame occurred on 96 circular and 314 direct requests.
  These are repeated frames.
  Separately, in all complete passages before a strike or interruption only one of 71 fresh straight requests with continuous touch feedback had body and ball moving along the proposed exit.
  See [the signed motion check](closure.json).
- Translating the circular waypoint by the existing roll forecast changed 10 of 20 pairs and added one stationary valid action, with a new later danger.
  Shortening only the direct staging offset changed 12 of 42, added one valid action, lost one and lost a retained turn.
  On 83167 at 59.629 s the direct change lifted travel from 0.484 to 1.432 m without a valid resolved follow-on.
  The stock player already touched again, controlled and passed, with the last delivery unresolved.
  At 251.148 s Away 2 moved 2.566 m jointly with the ball, then Home 11 intervened before Away 2's next physical touch.
  The final timing option left all three 83167 passages identical, including the block.
  See [the original cases](original-via.json.gz) and [the offset comparison](original-line.json.gz).
- In a separate [timing diagnostic](timing-summary.json), 85 of 94 first fresh carry choices required circling.
  Only nine reached a strike on that very choice in the archived cut, with a median excess of 0.512 s over the original lower bound.
  All four already aligned choices reached a strike, with a median excess of 0.011 s.
  This group is defined by the first fresh choice before an intervening foot.
  It differs from the lead's 85 first unpowered preparations in the quieter subset.
- The next trial used the approach's existing waypoint and the projected plant as one continuous path, with no extra stop.
  It increased the existing setup estimate only for circling candidates at the first new menu during an uninterrupted felt touch.
  It changed neither the menu nor the command used to execute the chosen kick.
  Five of 42 development choices changed.
  Two valid actions were gained, with one new danger.
  The sole extra joint run had an opponent touch at +0.075 s.
  Delaying the pressure forecast had reduced that option's estimated risk from 0.454 to 0.058.
  See [the false run](case-via-9892001-base-91.json.gz).
- Keeping the old pressure forecast and changing only the setup charge altered three of 42, adding one valid pass and no danger on those same development inputs.
  Every compared candidate kept its original risk and changed utility by exactly twice the added setup time in the adverse direction, within floating point tolerance.
  Neither timing approach added useful movement.
- In selection on 42 new receptions, both timing approaches introduced danger in the same two cases.
  One earlier danger replaced an existing late danger.
  The other appeared only in the longer check.
  Both lost zero valid actions.
  The full estimate won the diagnostic tie-break with one gained valid turn versus zero.
  That gain included a later residual strike during a chase.
  Both had already failed adoption.
  See [the full timing comparison](select-via-changes.csv) and [the cost-only comparison](select-cost-changes.csv).

## Locked results

Each cell uses stock first and the option second.
Parentheses give cases where the named flag appeared and disappeared.
A new danger is adverse even when another case improves.
Each setting used 20 openings from 9892500 through 9892519, with 45 s of releases and a further seven seconds to observe outcomes.
These are individual post-reception forks in running 11v11 games.

| Outcome | Reference | Reversed ends | Exchanged plans |
| --- | ---: | ---: | ---: |
| All pass strikes, both arms | 186 | 201 | 196 |
| Passive next contact, including exclusions | 177 | 190 | 179 |
| Eligible stock, option, intersection | 69, 69, 69 | 74, 74, 74 | 63, 63, 63 |
| Eligible passive, unintended recipient | 69, 8 | 74, 8 | 63, 8 |
| First menus, repriced menus, changed instructions | 63, 62, 7 | 68, 68, 6 | 60, 60, 6 |
| Retained at four seconds | 23 to 24 (+3 -2) | 24 to 23 (+1 -2) | 20 to 18 (+1 -3) |
| Valid receiver follow-on | 13 to 12 (+1 -2) | 17 to 16 (+0 -1) | 12 to 9 (+1 -4) |
| Valid passes | 9 to 8 | 11 to 10 | 8 to 6 |
| Valid carries | 4 to 4 | 6 to 6 | 4 to 3 |
| Valid with no residual strike in four seconds | 12 to 11 | 16 to 15 | 12 to 9 |
| Immediate loss | 6 to 6 | 6 to 6 | 9 to 9 |
| Rapid opposing contact after own strike | 3 to 3 | 2 to 2 | 2 to 2 |
| Four-second danger | 23 to 23 (+2 -2) | 23 to 25 (+3 -1) | 20 to 21 (+1 -0) |
| Danger by seven seconds from release | 28 to 28 (+2 -2) | 34 to 35 (+2 -1) | 30 to 32 (+2 -0) |
| Unresolved without four-second danger or break | 24 to 24 | 27 to 26 | 25 to 26 |
| Retained stationary turn | 14 to 15 (+2 -1) | 10 to 9 (+0 -1) | 11 to 10 (+1 -2) |
| Always within 1 m | 24 to 22 | 25 to 22 | 26 to 23 |
| Always within 1.5 m | 50 to 48 | 51 to 49 | 48 to 47 |
| Always within 2 m | 55 to 53 | 56 to 53 | 51 to 50 |
| Receiver alone moved at least 2 m | 8 to 7 | 7 to 7 | 7 to 8 |
| Joint movement at six checks | 4 to 3 | 2 to 2 | 3 to 3 |
| Joint movement with a valid follow-on | 0 to 0 | 2 to 2 | 1 to 1 |
| Retained escape with improved clearance | 0 to 0 | 1 to 1 | 0 to 0 |
| Run leaving the ball without a completed pass | 4 to 4 | 5 to 5 | 3 to 4 |

No paired window was missing or straddled a restart at the final interpolation edge.
The proximity counts use all matched pairs, including early passes, and every native 20 Hz sample as well as the six checks from +0.2 to +1.2 s.
A successful early pass can legitimately increase that gap.
The only additional two-metre run with exchanged plans separated by 4.67 m and lost the pass.
Neither immediate losses nor rapid block flags changed in any pair.
Later losses were decisive.

All source releases, including ineligible ones, remain in the six compressed val files.
For the same incoming pass, the test begins after the physical contact, so excluded launches share an unchanged stream.
On eligible plays the two reconstructed histories separately pass the same reception test.
For example, 9892502 reference event 26 travelled 9.79 m at 8.50 m/s, but Away 10 touched first instead of Home 9.
Neither side armed a branch.
See [the negative controls](preflight.json), [reference exclusions](held-base-audit.json), [reversed exclusions](held-flip-audit.json) and [exchanged exclusions](held-swap-audit.json).
The complete disagreement lists cover [reference](held-base-changes.csv), [reversed](held-flip-changes.csv) and [exchanged](held-swap-changes.csv) play.
The danger IDs are the union of new cases at either horizon.

## What the result can establish

A valid follow-on needs team retention and a commanded act by the same receiver before another foot, followed by a controlled delivery of at least 2 m, a separately touched and confirmed carry, or a goal.
A carry retouch must be at least 0.10 s later.
The team needs confirmation in its final spell, with a control or stable proximity after the last strike.
The full definitions, including earlier opponent control, whistles, goals and the endpoint test, are in the [protocol](protocol.md).
A control event is a game diagnostic.
An outgoing pass still in flight can leave retention unresolved.
A loss several seconds later can involve decisions by many other players.
These paired observations cannot establish real-world rates or targets.

The route estimate described the delay more closely when the original player actually struck on a repriced choice.
Only 7 of 44 repriced reference winners reached that same strike.
On those seven, mean absolute error fell from 0.350 to 0.173 s.
It fell from 0.380 to 0.211 s on 9 of 47 with ends reversed and from 0.359 to 0.191 s on 7 of 45 with plans exchanged.
These small survivor groups cannot establish that time alone predicts a playable route.
In changed cases the revised choice reached its own strike in 6 of 7, 6 of 6 and 3 of 6 cases respectively.
That did not deliver better football.
See [the decision outcomes](findings.json).

The original turns at changed decisions had both signs in every setting, split 3 and 4, 3 and 3, and 5 and 1.
Incoming body orientation remained lopsided.
Only one changed reference case was across the pass and all other changed cases faced more than 120 degrees from the incoming direction.
No changed case began facing along the pass.
Fresh sightings within 5 m occurred on 3 of 7, 1 of 6 and 2 of 6 changes.
Actual opponents within that distance occurred on 6 of 7, 3 of 6 and 2 of 6.
This is weak coverage of useful forward situations.
It does not rule out a more selective approach.

## Recommendation

Leave all four variants off.
Keep the route estimate only as an offline diagnostic.
At the next separate investigation measure whether the outgoing line is still reachable when the boot is available and the player has a clean observation after impact.
Use the same player and compare a turn, a direct carry and a pass against the first defender who can intervene.
Check unchanged incoming contacts, the stationary pass and two real carries before evaluating a new rule on fresh starts.
Keep preparation before contact in its own experiment.
See [verification, references and reproduction](CHECKS.md).

## Local handoff

The [verified patch](gather.patch) adds 27 research files under research/phase1/gather at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The isolated checkout is $EXPERIMENT_CHECKOUT.
No changes were staged or published.
The experiment depends on checked source substitutions at that exact commit and must be reviewed again after a source change.
The [readback](checked.json) covers every held block and all 17 compact cases.
All 56 focused checks and strict type checking passed.
The [resource ledger](cpu.jsonl) reached 165.696 charged CPU seconds including the post-run lock check at 11:28:53 UTC, about 49 minutes elapsed.
The final ledger entries also include local document checks.
