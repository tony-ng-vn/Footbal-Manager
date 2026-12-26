# What did the receiver do with the extra information?

**Changing only the defender records turned five carries into passes and one pass into a carry.**
All five targets were already eligible.
No newly available teammate won the comparison.
This tells us about the choice, while the [pilot](../README.md) measures the ball leaving the foot.

## Compare the first new choice

We looked for the usual receiver's first new kick commitment before another player intervened, a whistle, a powered strike or three seconds elapsed.
Reusing an older commitment did not count.
There was no new choice in 40 of 90 situations.
Both observers saw the ball at all 50 choices.
We set one aside because earlier intentions already differed.
The 49 remaining choices include all eight openings at both pressing levels.

| Press | Situations | No new choice | Earlier split | Matched | Original passes | With defender update | Gained | Lost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.64 | 52 | 26 | 0 | 26 | 6 | 10 | 4 | 0 |
| 0.86 | 38 | 14 | 1 | 23 | 9 | 9 | 1 | 1 |

After the reference fixture finished, we replayed the [ordinary chooser](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/choice/rank.ts) on the receiver's observations and required the original kick exactly.
We then tried only the opponent records from the inside glance, keeping the original ball, teammates, run estimates and scoring rules.
The updated ranking never controlled the player.
The [protocol](protocol.md) describes which comparisons qualify.

Seven further carries changed aim.
Five of those also changed swing.
All 14 retained passes kept their target.
The defender update added nine eligible teammates and removed none across the matched choices.
Of the five new pass choices, four had identical candidate lists.
The fifth added one candidate and chose someone else.
Newer and older defender records can occur together, including records present in just one view.

## Follow the early gains

[At 250 ms](../options/README.md), 24 added options came from the opponent records alone.
Seven more required changing both teams' records.
Several options can belong to one situation.

| Information needed at 250 ms | Added | No new choice | Compared later | Eligible with usual view at choice | Eligible with defender update | Picked in either ranking |
|---|---:|---:|---:|---:|---:|---:|
| Defenders alone | 24 | 10 | 14 | 7 | 12 | 0 |
| Both teams | 7 | 3 | 4 | 1 | 1 | 0 |

Those 18 options come from 16 situations.
The only first choice before 250 ms was outside this group.
Five of the nine options added at the first choice also appeared among these early gains.

In all 23 situations with a defender-related gain at 250 ms, the original and full-glance replays produced four and four pass strikes at press 0.64, then two and three at press 0.86.
Six situations had a strike in both, with no direct receptions in this group.
That count includes situations with no new choice and uses actual outcomes from the pilot.
The two live receivers can look, move and decide differently.

## When did the player request the pass?

Of the 17 situations with pass strikes in both live replays, 16 had the same [first pass request](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/replay.ts) time.
The remaining pair accounts for the largest change in strike time.
A request here means a pass intention with positive swing, which can occur after the kick choice.
We measure from the first request even if the player subsequently changes intention.
Across the 37 recorded pass strikes, the pass request stayed active at each decision from the first request until the strike.
That does not tell us whether the intended target stayed the same.

The five private switches to a pass coincided with two extra live strikes, one paired strike and two situations with neither.
The private switch to a carry occurred in a different situation from the one lost live pass.

## Inspect both directions

* At 78700005, press 0.64, away 6 decided to receive at 17.85 s.
  The extra view added away 11 at 250 ms.
  At 700 ms the ranking switched from carrying to passing to away 10, who was already eligible.
  The live pass request moved from 2.100 s to 1.350 s, 750 ms earlier.
  The wait from that request to the strike increased from 289.606 ms to 369.842 ms.
  The ball left 669.764 ms earlier.
  Away 10 controlled it 2.730 s after the strike, outside the direct reception window.
* At 78700007, press 0.86, away 8 decided to receive at 10.95 s.
  At 850 ms the defender update changed a pass to away 7 into a carry.
  Neither live replay produced a qualifying pass strike.
* At 78700003, press 0.86, home 4 kept a carry at the first choice with a different aim.
  The usual player eventually passed and the glance player did not.

These examples cannot identify the cause of the later strike times.
We already knew the outcomes for this development sample of eight openings against one unfamiliar squad.
The original pilot had too few paired openings at 0.86 for a timing conclusion.

## Reproduce the comparison

Use the [pilot instructions](../README.md) to generate `openings.jsonl` with the original commits.
Use the following fetch only if the diagnostic revision is missing.
Replace PATH/TO with the pilot output folder.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 70e1e9054c5e6c02d41354fdcb7b538c5452b63f
bash research/intelligence/stopping/receiving-glance/reproduce.sh --choices PATH/TO/openings.jsonl
```

Open `report.html` in the new folder.
It separates what the receiver saw, the private ranking and the recorded play.
The command checks the original trace, all 32 reference paths, the 180 observation pairs and the [saved counts by seed](results.json).
Read `choices.json` for each first choice and `decisions.json` for the summary.
The per-situation SHA-256 is `9d63504575e0464194acd5579872ec255bdb3f653223c62104f5ae4386ac0bfd`.

One low-priority worker on macOS arm64 with Node 24.13.0 used only openings 78700000 through 78700007 on 356cf8e with the 4d02730 receiver.
The first recount took 62.52 s (62.10 CPU seconds).
A clean run took 64.30 s (63.86 CPU seconds).
The integrated command including the case viewer took 62.99 s (62.51 CPU seconds).
All three produced identical rankings, eligibility checks and counts.
No new match policy, opponent, training or validation sample was used.
