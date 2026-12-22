# Can evolution teach the possession side to create chances?

**Yes, by turning it into a pressing side. Evolution over the five numbers of the coach's plan raised the possession side's shot difference by +4.81 shots per fifteen-minute opening (95% interval +3.79 to +5.84, bootstrap +3.79 to +5.90) on 24 fresh final openings, pooled over the frozen pressing side and the held-out low block, with 23 openings better and 1 worse. Against the pressing side alone, the side the question is about, the gain is +1.58 (+1.02 to +2.14).**
It stays in research. The evolved numbers press harder and play more directly than the reference pressing side's own, so adopting them would erase the contrast between the two reference teams that a game test pins, and that is a design decision for the tactics owner.

## Expectation

Registered before any selection, validation or final match was played. Only development openings from the train split (offsets 0 to 5) had been seen.

- **Question.** The reference possession side keeps the ball and almost never shoots against the reference pressing side. Can a search over the coach's plan fix that, and do the plans it finds climb a ladder?
- **Hypothesis.** The cause trace below says the drought is territorial and is not in the shooting rule. The possession side shot on 8 of its 10 kick choices inside 16 m, but it made a choice inside 35 m of goal in only one of three openings. Its plan numbers hold the block deep and passive, so the pressing side pins it in its own half. A search over the five plan numbers should therefore move territory first, cut the shots conceded by more than half and raise the side's own shots only a little, because even the pressing side against its own mirror creates only 0.42 shots per fifteen minutes. Expected: shot difference against the pressing side rises from about −1.2 to about −0.1 per fifteen-minute opening, a paired gain near +1.0. Against the held-out low block, which does not press, I expect a smaller gain of about +0.2 that may not clear zero.
- **Change.** The possession side's plan as the game's coach already holds it: `width`, `line`, `press`, `direct`, `support`, then, only if those saturate, the in-possession and out-of-possession anchors of the front five, mirrored left to right. No decision rule, sensor, motor or rule of the match changes. The plan is a TeamSpec, so every player still sees and moves exactly as before.
- **Baseline.** The reference possession plan from `src/eleven/coaching.ts`, unchanged, with its own squad abilities.
- **Primary metric.** Shot difference (shots for minus shots against) per fifteen-minute opening: the paired difference between the tuned plan and the reference plan against the same opponent, on the same opening, averaged over both ends. Higher is better. Training fitness is the same shot difference plus 2 × goal difference. A match with no shots and no goals scores 0 for both sides.
- **Opponents.** Training and selection: the frozen reference pressing side only. Final: the frozen pressing side on fresh openings and the held-out, research-only `lowBlock` plan, which is never used for training or selection. Head to head against the reference possession plan is reported as well.
- **Seeds.** Experiment 1 block. Train 100,000,000 to 149,999,999: offsets 0 to 99 for the cause trace, 10,000 upward for evolution runs (a fresh set per generation, shared by all candidates). Selection and ladder 150,000,000 upward. Validation 160,000,000 upward. Final 170,000,000 to 170,000,023, scored once after freezing. Demo 180,000,000 upward for clips.
- **Decision rule.** Win: the pooled paired gain in shot difference over the two final opponents clears zero in both the normal and the bootstrap 95% interval, clustered by opening, and the held-out low-block panel on its own is not negative in mean, and shots conceded do not rise in mean. Loss: the pooled interval lies wholly below zero. Anything else is a null. A win against the pressing side alone is reported as a familiar-opponent result, not as the headline. Whatever comes out is reported. After a null on validation I change one thing, log it and try again, at least twice.
- **Budget.** 3 workers on a shared ten-core machine. About 1,500 fifteen-minute openings (375 simulated hours): 250 for the cause trace, 600 for evolution, 250 for selection and the ladder, 100 for validation, 240 for the final, plus full ninety-minute matches for transfer.

## Results

Final openings 170,000,000 to 170,000,023, scored once after freezing ([results/final.json](results/final.json), commit `d7dbcdd`). Fifteen minutes each, every opening played from both ends. Shot difference is shots for minus shots against per fifteen-minute opening, from the possession side's point of view, averaged over the two ends. The paired difference is evolved minus reference on the same opening against the same opponent, clustered by opening.

| Panel | Matches per arm | Reference plan | Evolved plan | Paired difference | 95% interval | Bootstrap 95% | Gained / equal / lost |
| --- | ---: | ---: | ---: | ---: | --- | --- | --- |
| Pressing side (familiar, frozen) | 48 | −1.38 | +0.21 | +1.58 | +1.02 to +2.14 | +1.04 to +2.13 | 20 / 2 / 2 |
| Low block (held out) | 48 | +5.77 | +13.81 | +8.04 | +5.97 to +10.11 | +5.94 to +10.13 | 23 / 0 / 1 |
| **Pooled, registered** | 96 | +2.20 | +7.01 | **+4.81** | **+3.79 to +5.84** | **+3.79 to +5.90** | **23 / 0 / 1** |
| Head to head, evolved against reference | 48 | | 7 wins, 40 draws, 1 loss | goals +0.15 per match | +0.05 to +0.24 | +0.06 to +0.25 | 7 / 17 / 0 |
| Transfer: full 90-minute matches against the pressing side | 4 | goals 0–7, 1 point | goals 2–1, 6 points | shots 2–37 against 17–8 | too few to test | | |

**Verdict by the registered rule: win.** The pooled interval clears zero in both forms, the held-out low-block panel on its own is positive (+8.04), and shots conceded fell (−0.79 per opening, −1.05 to −0.54). The registered expectation was about +1.0 against the pressing side and +0.2 against the low block. The pressing-side gain landed close to that. The low-block gain was 40 times larger than predicted.

Totals over the 48 matches of each arm (24 openings, both ends):

| | Pressing side: reference | Pressing side: evolved | Low block: reference | Low block: evolved |
| --- | ---: | ---: | ---: | ---: |
| Shots for | 5 | 33 | 308 | 666 |
| Shots against | 71 | 23 | 31 | 3 |
| Goals | 0–4 | 6–1 | 29–4 | 57–0 |
| Pass strikes | 4,751 | 3,989 | 5,096 | 4,009 |
| Possession share | 0.43 | 0.58 | 0.34 | 0.43 |
| Territory (−1 own goal to +1 theirs) | −0.17 | +0.04 | +0.17 | +0.36 |
| Time with the ball in the final third | 7% | 20% | 41% | 59% |
| Coach adjustments per match | 5.8 | 4.2 | 0.06 | 0.04 |

Against the pressing side the evolved plan wins mostly by not being pinned: shots against fell in 18 of 24 openings and rose in 4, from 71 to 23, while its own shots rose from 5 to 33. It passes less (−16 pass strikes per match), keeps the ball more and spends almost three times as long in the final third. Against the low block it does the same thing to a side that never presses, and the shots pour in: 13.9 per match. Goals followed shots in both panels. Head to head the evolved plan beat the reference in 7 of 48 matches and lost 1, with 97 shots to 7.

The two openings the evolved plan lost against the pressing side were 170,000,001 (−1.0) and 170,000,006 (−0.5), and the one it lost against the low block was 170,000,010 (−3.5). In both openings lost against the pressing side the evolved side took no shot and conceded one or two more than the reference. At 170,000,001 four of the five shots it conceded at home came in eight seconds (302 to 310 s), one attack with its rebounds. The largest gain against the pressing side, 170,000,019 (+5.0), is the reverse: the reference conceded eight shots over the two ends, the evolved side none, and it scored at 771 s. At 170,000,010 against the low block the evolved side took 20 shots to the reference's 27 over the two ends, and scored three goals to two. Every shot and goal of these openings is listed in [results/audit.json](results/audit.json). On demo openings, [the clips](media.json) show one of each: at 180,000,037 the evolved #9 shoots at 48.5 s where the reference side never takes the ball more than 3 m past halfway, and at 180,000,063 the evolved side chases for 43 s without winning the ball and concedes a shot at 46.6 s.

**Transfer** ([results/transfer.json](results/transfer.json)). The search only ever played fifteen-minute openings. On two unused final openings, each played once at home and once away for ninety minutes with the coach adjusting throughout, the reference plan took 1 point from 4 matches, scored none and conceded 7, with 2 shots to 37. The evolved plan took 6 points (one win, three draws), scored 2 and conceded 1, with 17 shots to 8. It held 56% of the ball against 44%. That is four matches per arm: it shows the plan does not collapse over a full match, not a measured gain.

| Opening | Possession side at | Reference plan | Evolved plan |
| --- | --- | --- | --- |
| 170,001,000 | home | 0–0, shots 0–8 | 1–0, shots 4–1 |
| 170,001,000 | away | 0–2, shots 0–16 | 0–0, shots 2–0 |
| 170,001,001 | home | 0–4, shots 0–10 | 1–1, shots 7–7 |
| 170,001,001 | away | 0–1, shots 2–3 | 0–0, shots 4–0 |

### What the evolved plan does differently

The search moved four of the five numbers toward the pressing side's values, and three of them past those values. Width did not move:

| Number | What it does in the game | Reference possession | Reference pressing | Evolved |
| --- | --- | ---: | ---: | ---: |
| `width` | lateral spread of the anchors | 1.04 | 1.00 | 1.05 |
| `line` | metres the whole block stands upfield of its usual line | 1 | 3 | 2.42 |
| `press` | preference for closing down over holding shape, 0 to 1 | 0.64 | 0.86 | **0.92** |
| `direct` | preference for forward progress over recycling, 0 to 1 | 0.32 | 0.65 | **0.73** |
| `support` | metres the pivot and the two eights drop toward their own goal to offer a short exit | 1 | 0 | **−0.84** |

In football terms:

- **It defends higher.** The block stands 1.4 m further up the pitch.
- **It presses sooner.** A defender's reaction allowance when closing down the carrier shrinks from 1.36 to 1.08 steps, and a player screens a passing lane from up to 12.3 m away instead of 9.8 m ([decisions.ts](../../../../src/eleven/decisions.ts), `reaction` and `screen`).
- **It passes forward.** A pass's value weighs open room by 0.87 instead of 1.37 and forward metres by 0.20 instead of 0.14 per metre. It plays 16 fewer passes per match against the pressing side and 23 fewer against the low block.
- **Its midfield stops coming short.** The pivot and both eights used to drop a metre to show for the ball. They now stand 0.84 m higher.
- **The coach intervenes less.** With less pressure in its own half the in-game coach dropped the line or the support 4.2 times per opening instead of 5.8.

**Where its attacks end now.** The cause trace again, on the same three development openings with the possession side at home ([log](logs/trace-final.json)): the frozen plan reached the final third in 39 of 124 spells (reference 6 of 133, round-one plan 28 of 139), got within 16 m of goal 17 times (reference 2) and made 505 kick choices inside 35 m (reference 43). The pressing side's entries into the final third fell from 71 to 21. None of the 497 choices beyond 16 m was a shot (shot utility −1.9 to −10.5 against +0.2 to +1.3 for the chosen carry or pass), and inside 16 m it shot on 3 of 8. Against the low block the move is the same on a side that does not press ([log](logs/trace-final-low-block.json), [reference](logs/trace-reference-low-block.json)): final-third entries in 71 of 109 spells against 56 of 103, 31 shots against 18, and the low block's own entries fell from 18 to 8. The plan moves the team to where shots happen. The shooting range of the common brain, the same for both arms, still decides when.

### Exploit audit

The flags from the final matches ([results/final.json](results/final.json)), summed over the 48 matches of each arm:

| Panel | Arm | Contact bursts | Repeat strikes | Concentrated contacts | Furthest outside (m) |
| --- | --- | ---: | ---: | ---: | ---: |
| Pressing side | Reference | 888 | 0 | 0 | 1.17 |
| Pressing side | Evolved | 857 | 0 | 0 | 1.45 |
| Low block | Reference | 617 | 0 | 0 | 1.07 |
| Low block | Evolved | 642 | 0 | 0 | 1.37 |
| Head to head | Reference | 753 | 0 | 0 | 0.96 |
| Head to head | Evolved | 760 | 0 | 0 | 0.97 |
| Transfer, 4 full matches | Reference | 426 | 0 | — | 1.20 |
| Transfer, 4 full matches | Evolved | 460 | 0 | — | 0.91 |

No arm has a repeated strike or a player taking most of the team's contacts. Contact bursts differ from the reference by 3.5% (fewer, against the pressing side) and 4.1% (more, against the low block), and are 8% higher in the four transfer matches. The furthest any evolved runner left the pitch is 1.45 m, against 1.17 m, under the 1.5 m audit limit.

A correction to the validation entry below: it quoted only the low block's flags. Against the pressing side in validation the evolved plan had 484 contact bursts against 390 and one repeated strike against none. The final matches, twice as many, did not repeat either.

**What the counted shots are** ([results/audit.json](results/audit.json), [audit.py](audit.py)). The 192 panel matches of the final, replayed with events kept. The replay's totals and its lost openings equal the scored ones. A shot within 5 s of the same side's previous shot counts as the same attack.

| Panel | Arm | Shots | Attacks | Shots per attack | Goals per shot | Median range (m) | Beyond 20 m | Shots by shirt |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Pressing side | Reference | 5 | 5 | 1.00 | 0.00 | 15.9 | 0% | #9 4, #10 1 |
| Pressing side | Evolved | 33 | 27 | 1.22 | 0.18 | 14.3 | 3% | #9 25, #10 4, #8 3, #7 1 |
| Low block | Reference | 308 | 240 | 1.28 | 0.09 | 14.2 | 0.3% | #8 112, #10 103, #9 93 |
| Low block | Evolved | 666 | 501 | 1.33 | 0.09 | 14.2 | 0% | #8 244, #10 226, #9 193, others 3 |

The extra shots are extra attacks, not rebounds and not long-range attempts. Against the low block attacks rose about as much as shots (2.1 times), shots per attack stayed near 1.3, the median range is the same and so are goals per shot. Against the pressing side the attacks it conceded fell from 59 to 19. More attacks reach shooting range, and what happens there is the same as before. I read the shots, goals and possession changes of every clip window and of the lost and most-gained final openings from their events; I did not watch rendered video.

### Ladder

Every centre of both rounds on one Elo scale ([ladder.json](ladder.json)), anchored at the reference plan (1000) and played against the reference and the frozen pressing side on 8 selection openings from both ends (272 matches):

| Entry | Step | Elo | 95% interval |
| --- | ---: | ---: | --- |
| Reference possession plan | 0 | 1000 | anchor |
| Frozen pressing side | 0 | 1041 | 1029 to 1056 |
| Round 1, generation 2 | 2 | 999 | 966 to 1025 |
| Round 1, generation 4 | 4 | 999 | 962 to 1039 |
| Round 1, generation 6 | 6 | 1031 | 979 to 1086 |
| Round 2 start: pressing numbers on the reference roles | 6 | 1073 | 1023 to 1126 |
| Round 2, generation 1 | 7 | 1031 | 1017 to 1048 |
| Round 2, generation 2 | 8 | 1052 | 998 to 1109 |
| **Evolved plan, frozen (round 2, generation 3)** | 9 | **1063** | **1019 to 1117** |
| Round 2, generation 4 | 10 | 1041 | 997 to 1077 |

Round 1 stayed at the reference's level. Round 2 started above the pressing side, and its checkpoints sit between 1031 and 1073. The frozen plan's interval clears the reference, but the round-two checkpoints cannot be told apart from each other or from the round-two start: most of these matches end 0–0, and Elo counts only results. On shot difference, the registered measure, the same matches do separate them ([results/selection.json](results/selection.json)): +2.50 per opening for the frozen plan against the reference (+0.89 to +4.11), +1.12 for the round-two start.

### Clips

Three comparisons from kickoff on demo openings ([media.json](media.json)), reference plan on the left and evolved plan on the right, each starting while the two recordings are still the same match. They were found by scanning the first 75 s of 120 demo openings against the pressing side and 40 against the low block for a shot by one arm and not the other; against the pressing side only one opening had an evolved shot inside a minute, and none had a reference side conceding one. Captions were checked against each recording's events and ball positions, not by watching video.

| Clip | Opening | Window | What happens |
| --- | --- | --- | --- |
| `evolved-shoots-against-the-press` | 180,000,037, pressing side | 0 to 52 s | Split at 2.3 s. The reference side never takes the ball more than 3 m past halfway. The evolved side keeps it in the pressing side's half and #9 shoots from 14 m at 48.5 s. |
| `evolved-pins-the-low-block` | 180,000,014, low block | 0 to 50 s | Split at 3.6 s. The reference side and the low block trade the ball around halfway. The evolved side wins it at halfway and shoots twice from about 16 m, at 39 s and 47 s. |
| `evolved-concedes-a-shot` (worse) | 180,000,063, pressing side | 0 to 50 s | Split at 2.2 s. The reference side holds the ball around halfway for half a minute. The evolved side chases for 43 s without winning it, is pushed back toward its box and concedes a shot from 17 m at 46.6 s. |

[shotmap.json](shotmap.json) holds every shot of both arms on 24 demo openings against the pressing side and [shotmap-low-block.json](shotmap-low-block.json) on 4 against the low block, for a before and after picture. Demo openings are for looking, not for statistics.

## Cause trace (development openings, before any search)

Three steps on six development openings (train seeds 100,000,000 to 100,000,005), fifteen minutes each, both ends, always against the frozen pressing side. 198 matches. Logs: [swap](logs/swap.json), [levers](logs/levers.json), [trace](logs/trace.json).

**1. Where attacks end.** [trace.ts](trace.ts) listens to every option value the player on the ball computes and rebuilds the utility the brain compares. It reproduced the brain's choice on every one of 520 kick choices inside 35 m of goal, so the numbers below are the brain's own. Three openings, possession side at home:

| Side | Possession spells | Reached the final third | Reached 25 m from goal | Kick choices inside 35 m | Shots |
| --- | ---: | ---: | ---: | ---: | ---: |
| Possession | 133 | 6 | 2 | 43 | 1 |
| Pressing | 137 | 71 | 23 | 477 | 2 |

- 127 of the possession side's 133 spells ended with the ball lost to the press, almost all before the final third.
- When it did get inside 16 m it chose to shoot on 8 of 10 choices. The shooting rule is not the cause.
- From 20 m outward a shot is never close: its utility averages −5 to −11 against about +0.4 for the chosen carry or pass. The base value `10.8 − 0.6 × range` and a lane risk near 0.75 put the shooting range at about 18 m for both sides. The pressing side made 477 choices inside 35 m and shot on 4.

**2. Which ingredient.** The possession side with one ingredient taken from the pressing side:

| Possession side with | Shots for | Shots against | Territory | Time in final third |
| --- | ---: | ---: | ---: | ---: |
| nothing changed (reference) | 0.08 | 1.25 | −0.198 | 6.2% |
| the five plan numbers | 0.17 | 0.33 | +0.029 | 20.7% |
| in-possession anchors | 0.08 | 1.25 | −0.123 | 7.1% |
| out-of-possession anchors | 0.00 | 2.00 | −0.173 | 6.4% |
| duties | 0.50 | 1.08 | −0.154 | 7.0% |
| squad abilities | 0.08 | 1.75 | −0.164 | 6.8% |
| everything but abilities | 0.17 | 0.50 | +0.032 | 17.6% |
| the whole pressing side (mirror) | 0.42 | 0.42 | 0.000 | 15.1% |

Only the five numbers move territory. Anchors, duties and abilities do not. The mirror row sets the scale: two pressing sides create 0.42 shots each per fifteen minutes, so the pressing side's 1.25 against the reference comes from the reference plan's weakness and is not a property of pressing.

**3. Which number.** One number at a time set to the pressing side's value:

| Possession plan with only | Shots for | Shots against | Territory |
| --- | ---: | ---: | ---: |
| `width` 1.04 → 1.0 | 0.25 | 1.92 | −0.194 |
| `line` 1 → 3 | 0.33 | 1.42 | −0.131 |
| `press` 0.64 → 0.86 | 0.00 | 1.25 | −0.140 |
| `direct` 0.32 → 0.65 | 1.00 | 1.33 | −0.105 |
| `support` 1 → 0 | 0.08 | 3.17 | −0.208 |
| all five together | 0.17 | 0.33 | +0.029 |

`direct` alone lifts the side's own shots twelve-fold and leaves the shots against untouched. No single number cuts the shots against, and `support` alone makes them worse, yet all five together cut them by three quarters. The numbers interact, which is the case for a joint search instead of five separate sweeps. Each cell is only six openings. They guide the search and are not results.

**4. The held-out low block over a full half.** It had only had short runs, so the reference possession side played it for 45 minutes on two development openings from both ends ([log](logs/lowblock-half.json)). It holds up: no crash, both sides pass (possession side 303 to 343 pass strikes, low block 141 to 172), scores 1–1, 1–0, 1–0 and 0–0, nobody further than 0.93 m outside the pitch. It is also a different game: the low block never presses, so the reference possession side already took 15, 17, 10 and 23 shots per half (5.4 per fifteen minutes) and conceded 1, 1, 3 and 0. The drought is specific to being pressed. Against the low block there is far less room to improve and far more shot noise.

**What the plan numbers can and cannot reach.** They reach territory and shots conceded, and through `direct` the side's own shots. They cannot reach the shooting range itself: that is the shot's base value in the common brain, shared by both sides.

## Improvements

One entry per round, written before the next run starts, summarised in the table. The full entries follow. Commands are under Reproduce.

| # | Expected | Observed | Change made |
| --- | --- | --- | --- |
| 0 | The drought comes from the shooting rule or the plan. Swap one ingredient at a time and trace every kick choice near goal. | It is territorial. The side shot on 8 of 10 choices inside 16 m but reached the final third in 6 of 133 spells. Only the five plan numbers move territory, and they interact. | Search the five numbers jointly. Report the shooting range of the common brain (about 18 m) as out of reach of any plan number. |
| 1 | Cross-entropy search from the reference plan (8 candidates, 3 openings each, 6 generations, 324 matches) lifts fitness from about −2 toward 0. | No climb: the centre scored −2.33 to −0.17 and ended at −2.33. Six matches per candidate cannot separate plans closer than one shot. A pooled fit over all 54 candidates still pointed along `line`, `direct`, `press` and against `support`. | More openings before more generations: 12 matches per candidate, mirrored pairs, half the spread, and a start chosen on fresh openings among three evidence-backed plans. |
| 2 | From the best start (the pressing side's numbers on the reference roles), four generations of evolution strategies (336 matches) hold fitness near 0 and climb by about +0.3. | A climb: +0.67, −0.17, +1.08, +1.58 on fresh openings. On common selection openings the round-two checkpoints scored +0.13 to +1.50 against −1.00 for the reference. | Freeze generation 3 of round two, chosen by fitness on selection openings, and validate it before any final score. |
| 3 | On 12 validation openings: about +1 shot difference against the pressing side and +0.2 against the held-out low block. | +1.25 (0.37 to 2.13) against the pressing side and +6.92 (5.51 to 8.32) against the low block, 30 times the prediction. | None. The frozen plan went to the final openings once. |
| 4 | Final, 24 openings: about the validation numbers, +1.25 and +6.9. | +1.58 (1.02 to 2.14) against the pressing side, +8.04 (5.97 to 10.11) against the low block, pooled +4.81 (3.79 to 5.84). A win by the registered rule. | None to the plan. Transfer, shot audit, traces and clips run afterwards, on unused seeds or on the same final matches without rescoring. |
| 5 | Over full matches the gain holds. Against the low block many extra shots are second attempts in the same attack, so attacks rise less than shots. | Four ninety-minute matches per arm: 6 points to 1, shots 17–8 against 2–37. Wrong about rebounds: attacks against the low block rose from 240 to 501, as much as shots, at the same range and the same goals per shot. | None. Not promoted: the evolved plan presses harder and plays more directly than the reference pressing side, which a game test forbids. |

### Round 1: search the five numbers from the reference plan

- **Expected.** Starting at the reference plan, a cross-entropy search (8 candidates, best 3 kept, 3 fresh openings per generation, both ends, 6 generations, 324 matches) drifts toward a higher line, more pressing and more direct passing, and its centre's fitness rises from about −2 toward 0 within six generations.
- **Observed.** No climb. The centre scored −2.33, −0.17, −1.17, −1.33, −1.83 and −2.33 on its six sets of openings, and the candidates around it averaged between −1.71 and −2.52. The final centre is `width` 0.985, `line` 2.77, `press` 0.50, `direct` 0.565, `support` −0.01. Six matches per candidate do not separate plans that differ by less than about one shot, so keeping the best three of eight mostly kept the luckiest three. The signal was there all the same: one linear fit over all 54 candidates ([trend.py](trend.py), [log](logs/trend-r1.json)) gives fitness slopes per search step of `line` +1.08 ± 0.26, `direct` +0.70 ± 0.20, `press` +0.52 ± 0.26 and `support` −0.41 ± 0.25. That is the direction of the pressing side's numbers, and the search moved along three of the four and went the wrong way on `press`.
- **What the round-one plan does anyway.** The same trace on the same three development openings ([log](logs/trace-r1.json)): the final round-one centre reached the final third in 28 of 139 spells (reference 6 of 133) and made 250 kick choices inside 35 m of goal (reference 43), while the pressing side's final-third entries fell from 71 to 37. Shots did not follow: 1 for, as before. Of its 250 choices, 244 were from beyond 16 m and none of those was a shot (shot utility −4 to −10 against +0.3 to +0.4 for the chosen carry). Territory is in reach of the numbers. Turning territory into shots runs into the shooting range of the common brain.
- **Change (decided after generation 3, before round 1 finished).** Round 2 adds openings before generations and takes smaller steps: 6 openings per candidate instead of 3 (12 matches each), 6 candidates in mirrored pairs with a rank-weighted step (evolution strategies) instead of keeping the best 3, and half the spread. It starts from whichever of three plans scores best on 6 fresh training openings (seeds 100,005,000 to 100,005,005): the round-one centre after generation 1, the final round-one centre, or the reference roles with the pressing side's five numbers, the point the cause trace found. The choice is made by a script ([pick_start.py](pick_start.py)) so the laptop never waits on me.

### Round 2: more openings, smaller steps, start from the best evidence-backed plan

- **Start chosen by the registered comparison** ([log](logs/compare-bridge.json), 6 fresh training openings, both ends, 48 matches):

| Plan | Shots for | Shots against | Fitness | Territory |
| --- | ---: | ---: | ---: | ---: |
| Reference | 0.08 | 0.83 | −0.75 | −0.159 |
| Round-one centre after generation 1 | 0.75 | 1.42 | −1.33 | −0.067 |
| Final round-one centre | 0.25 | 0.67 | −0.58 | −0.089 |
| Reference roles with the pressing side's five numbers | 0.58 | 0.33 | +0.25 | +0.035 |

  Round 2 therefore starts at `width` 1.0, `line` 3, `press` 0.86, `direct` 0.65, `support` 0. The round-one centre that had looked best on its own three openings (−0.17) was the worst of the three here, which is what selection on six matches buys.
- **Expected.** Evolution strategies with 6 candidates in mirrored pairs, 6 openings each (12 matches per candidate), spread 0.5, four generations, 336 matches. From this start the centre should hold a fitness near 0 and drift a little further along `line` and `direct`. I expect a small climb of about +0.3 and no collapse. If the centre's fitness falls below the start's, the start itself is the plan to freeze.
- **Observed.** A climb, on fresh openings each generation. The centre scored +0.67, −0.17, +1.08 and +1.58, and the candidates around it averaged +0.35, +0.56, +0.81 and +0.65. Every one of the four generations sat above anything round 1 produced. The centre moved from the start to `width` 1.05, `line` 2.48, `press` 0.92, `direct` 0.74, `support` −1.02: a little more pressing and directness, a slightly lower line, and the midfield standing a metre higher instead of dropping to show. These centre scores come from different openings each, so the ladder on common selection openings is the fair comparison.
- **Change.** No new search. Every centre of both rounds goes on one ladder against the reference and the frozen pressing side on 8 selection openings, both ends (272 matches). The centre with the highest fitness against the pressing side in those same matches is frozen ([select.ts](select.ts)), then validated against the held-out low block before any final score.

### Selection and validation of the frozen plan

- **Selection** ([selection.json](results/selection.json), 8 selection openings, both ends, the ladder's own matches). Fitness against the pressing side by checkpoint: reference −1.00; round 1 after generations 2, 4 and 6: −1.69, −1.88, −1.31; round 2 start +0.13, then +0.00, +0.88, **+1.50** and +0.19 for generations 1 to 4. Generation 3 of round 2 was frozen as [specs/final.json](specs/final.json): `width` 1.048, `line` 2.42, `press` 0.92, `direct` 0.73, `support` −0.84. The last generation scored lower than the one before it on these openings although its numbers differ only in the second decimal, so the difference between the two is opening noise, and the choice of generation 3 over 4 is a coin toss that the validation below has to carry.
- **Expected on validation** (12 fresh openings, both ends, against the pressing side and, for the first time, the held-out low block): a gain of about +1 shot difference against the pressing side, and about +0.2 against the low block, possibly not clear of zero.
- **Observed** ([validation.json](results/validation.json), 96 matches). Against the pressing side: shot difference 0.00 against the reference's −1.25, a paired gain of +1.25 (95% interval 0.37 to 2.13; 9 openings gained, 1 equal, 2 lost); shots 13 against 2, shots conceded 13 against 32, goals 4–2 against 0–4 over 24 matches. Against the low block the gain was far larger than I expected: shot difference 11.96 against 5.04 per opening, a paired gain of +6.92 (5.51 to 8.32; 12 gained, none lost); shots 293 against 133, conceded 6 against 12, goals 22–0 against 8–2. I had predicted +0.2. The low block never presses, so a side that stands higher and wins the ball back near the box shoots again and again. The audit flags did not move with it: no repeated strikes, no concentrated contacts, contact bursts 336 against 290, nobody more than 0.94 m outside the pitch.
- **Change.** None. The plan stays frozen as committed and goes to the final openings once. Because the low-block numbers are ten times the size of the pressing-side numbers, the pooled figure is mostly the low block. The report gives both panels and treats the pressing-side panel as the answer to the question asked.

### Final, scored once

- **Expected.** The frozen plan unchanged on the 24 final openings, both ends, against the pressing side and the held-out low block, with the reference plan on the same openings: about the validation numbers, +1.25 against the pressing side and +6.9 against the low block.
- **Observed** ([final.json](results/final.json), 240 matches with the head to head). +1.58 against the pressing side (1.02 to 2.14; 20 gained, 2 equal, 2 lost), +8.04 against the low block (5.97 to 10.11; 23 gained, 1 lost), pooled +4.81 (3.79 to 5.84, bootstrap 3.79 to 5.90; 23 gained, 1 lost). Shots conceded fell by 0.79 per opening. Head to head the evolved plan won 7, drew 40 and lost 1. A win by the registered rule.
- **Change.** None to the plan. The final seeds 170,000,000 to 170,000,023 are spent.

### After the final: transfer, shot audit, traces and clips

Nothing here rescored the final or changed the plan. The transfer used unused final seeds. The shot audit replays the 192 panel matches of the final deterministically with events kept, and asserts that its totals and its lost openings equal the scored ones.

- **Transfer, observed.** Over four full ninety-minute matches per arm against the pressing side, the evolved plan took 17 shots to 8 against the reference's 2 to 37, and 6 points to 1.
- **Expected from the shot audit** (written after the transfer, before the audit ran). The evolved plan's extra shots against the low block include many second attempts in the same attack, so its attacks rise less than its shots, and its shots are not taken from further out than the reference's, because no plan number changes the value of a shot.
- **Observed.** Wrong on the first half. Against the low block the evolved plan took 1.33 shots per attack against the reference's 1.28, so its attacks rose as much as its shots (240 to 501): the extra shots are extra attacks, not second attempts. Right on the second: the median range is 14.2 m for both, and no evolved shot against the low block came from beyond 20 m. Against the pressing side 33 shots came from 27 attacks and 6 became goals, against 5 shots, 5 attacks and none. The traces of the frozen plan on development openings show where the extra attacks come from: it reaches the final third in 39 of 124 spells against 6 of 133. Clips: three comparisons from kickoff on demo openings, found by scanning the first 75 s of 120 demo openings against the pressing side and 40 against the low block.
- **Change.** None. The shot-preference probe queued by the previous session ([probe_shoot.py](probe_shoot.py)) was not run: it tests a different candidate, and its result would not bear on this one.

## Limits

- **The headline is mostly the held-out low block.** The registered measure pools the two final opponents with equal weight, so the pooled +4.81 is the mean of +1.58 and +8.04, and five sixths of it comes from the low block. Against the pressing side, the opponent the question names, the gain is +1.58, and the evolved side still takes only 0.69 shots per fifteen minutes. Its own shots rose, but most of the gain against the pressing side is shots it stopped conceding: 71 down to 23.
- **The low block was never a fair test of a possession side.** It never presses and its line stands 4 m deeper than usual, so any side that pushes up and wins the ball back near its box shoots again and again. The reference possession side already out-shot it by 5.8 per opening. The gain there says the evolved plan pins a passive opponent harder. It does not say the plan would beat an unfamiliar active opponent. The panel has one held-out opponent, and that is the main gap in the evidence.
- **Shot difference counts attempts, not quality.** Goals followed the shots in the final (6–1 against 0–4 against the pressing side, 57–0 against 29–4 against the low block), but there are few goals against the pressing side: seven in 96 matches. The shot audit finds no inflation: shots per attack and the median range are the same for both arms, and goals per shot are the same against the low block.
- **Fifteen-minute openings.** Every search, selection, validation and final match was a fifteen-minute opening, all inside the first half. Fatigue, the coach's longer responses and the change of ends only enter through the transfer matches, and there are four of each arm. Over those eight matches the evolved plan kept its advantage (17 shots to 8 against 2 to 37), which says the plan holds up over ninety minutes, not by how much.
- **One frozen opponent in training.** The pressing side never adapted. The brief's plan league, alternating best responses for both sides, was not run and was not registered. A pressing side retuned against the evolved plan might take the gain back.
- **Selection noise.** Generation 3 was chosen over generation 4 by 1.3 fitness points on 8 selection openings, with numbers that differ in the second decimal. Validation and the final carry the choice, and the ladder cannot tell the late round-two checkpoints apart.
- **The shooting range was out of reach.** No plan number changes the value of a shot, so both sides still shoot only from inside about 18 m. The separate shot-preference probe ([shoot.ts](shoot.ts), [probe_shoot.py](probe_shoot.py)) was written for that and was not run. It is not part of this result.
- **Runners leave the pitch a little further.** The furthest any evolved runner left the pitch was 1.45 m against 1.17 m for the reference. That is under the 1.5 m audit limit, but closer to it.

## Is any of this promotable?

AGENTS.md treats the reference teams as configuration, so the frozen plan is a five-number change to `possession` in [src/eleven/coaching.ts](../../../../src/eleven/coaching.ts). It passes the protocol's evidence gates: a held-out comparison won (the low block, 23 of 24 openings better), the frozen plan played whole matches (the transfer above) and the exploit flags did not rise in kind: no repeated strikes, no concentrated contacts, contact bursts within about 4% of the reference in both panels.

It should not be promoted as it stands, for a reason outside the evidence: it is no longer a possession side. Its `press` (0.92) and `direct` (0.73) are above the reference pressing side's own (0.86 and 0.65), and its midfield no longer drops to show (`support` −0.84 against 0). The game has two reference teams so that they play differently. [tests/eleven-coaching.test.ts](../../../../tests/eleven-coaching.test.ts) pins that: it asserts `intensity.press > possession.press && intensity.direct > possession.direct`. The evolved numbers fail that assertion. Promoting them would turn the game's two contrasting styles into two pressing styles, and would fix the possession side by deleting the possession style.

A promotion would need:

1. A decision by the tactics owner (coordinating with the player owner and the orchestrator, per the [handoff table](../../../../docs/HANDOFF.md#who-changes-what)) on what the possession side is for. If it must stay a possession side, the search has to be rerun with that registered as a constraint, for example `press` and `direct` held below the pressing side's, or possession share as a floor. That is a new experiment with fresh final seeds.
2. If the owner accepts a pressing possession side: one separate, labelled commit that changes the five numbers in `coaching.ts`, rewrites the style assertion in `tests/eleven-coaching.test.ts` deliberately, and keeps `npm test` green, with this report as the evidence.
3. More transfer evidence than four full matches per arm, and a second held-out opponent that presses, because the only held-out opponent here is a passive one.
4. A look at the in-game coach's two responses, which were tuned for the old numbers: with the evolved plan the coach made fewer adjustments (4.2 against 5.8 per opening against the pressing side).

## Simulations

All 11v11, counted from the ledger of fresh matches, the ladder and evaluation outputs and the trace logs ([results.json](results.json), `simulations.byPhase`). Matches answered from a cache are counted once. Interrupted batches are not counted.

| Phase | Matches | Simulated minutes | CPU hours (estimated) |
| --- | ---: | ---: | ---: |
| Cause trace: ingredient swaps, one-number levers, the low block over a half | 196 | 3,060 | 0.85 |
| Decision traces (`trace.ts`), development openings | 15 | 225 | 0.06 |
| Round 1 search | 324 | 4,860 | 1.35 |
| Round 2 start comparison | 48 | 720 | 0.20 |
| Round 2 search | 336 | 5,040 | 1.40 |
| Ladder and selection, 8 selection openings | 272 | 4,080 | 1.13 |
| Validation, 12 openings | 96 | 1,440 | 0.40 |
| Final, 24 openings, with the head to head | 240 | 3,600 | 1.00 |
| Transfer, eight full matches | 8 | 720 | 0.20 |
| Shot audit, the final's panel matches replayed with events | 192 | 2,880 | 0.80 |
| Demo openings: clip scan and shot maps | 376 | 1,240 | 0.34 |
| Clip recordings | 6 | 5 | 0.00 |
| **Total** | **2,109** | **27,870 (464 hours)** | **7.7** |

Training, the two searches and the start comparison, took 708 matches and 10,620 simulated minutes. Decisions: 735.8 million player decision ticks (22 players at 20 Hz). The registered budget was about 1,500 fifteen-minute openings (375 simulated hours); the audit and the clip scouting account for most of the excess.

CPU hours are estimated from simulated minutes at 15 CPU-seconds per fifteen minutes. The laptop slept during the run, so the per-match timers are not used. Measured costs were 9.8 CPU-seconds per fifteen minutes on a quiet machine (the final), 19.8 under contention (validation) and 30.8 on a heavily loaded machine (the transfer: 24.6 worker CPU-minutes for eight ninety-minute matches), so the true total lies between about 5 and 16 CPU hours.

## Reproduce

The scripts are those at the head of `utkarsh/coach-plan-es`. The engine and `research/rl/core` are unchanged from `2c16ab1` throughout, which is what keeps the cached matches valid. Run from the repository root with `RL_WORKERS=2` (the search ran with 3; the result does not depend on the worker count). Python is `research/intelligence/.venv/bin/python`. Every script caches finished matches under the ignored `artifacts/rl/`, so a rerun resumes. The cache assumes `src/` and `research/rl/core` are unchanged.

```bash
py=research/intelligence/.venv/bin/python
x=research/rl/experiments/01-coach-plan-es
cd $x
# Cause trace, development openings 100,000,000 to 100,000,005
$py swap.py                                   # logs/swap.json
$py levers.py                                 # logs/levers.json
node trace.ts --home specs/baseline.json --away specs/intensity.json --seeds 100000000,100000001,100000002   # logs/trace.json
$py lowblock_check.py 2                       # logs/lowblock-half.json
# Round 1
$py train.py --run r1 --space numbers --generations 6 --population 8 --openings 3 --sigma 1 --decay 0.9 --offset 10000
$py checkpoints.py r1:0,1,2,3,4,5,6
$py trend.py r1                                # logs/trend-r1.json
node trace.ts --home specs/r1-gen-06.json --away specs/intensity.json --seeds 100000000,100000001,100000002   # logs/trace-r1.json
# Round 2: choose the start, then search
$py compare.py bridge 5000 6 reference specs/r1-gen-01.json specs/r1-gen-06.json pressing-numbers
$py pick_start.py logs/compare-bridge.json runs/r2-start.json
$py train.py --run r2 --space numbers --method es --lr 1.5 --generations 4 --population 6 --openings 6 --sigma 0.5 --decay 0.9 --offset 20000 --start runs/r2-start.json
$py checkpoints.py r1:0,2,4,6 r2:0,1,2,3,4 --count 8   # writes ladder.config.json; the frozen entry is marked "final" after select.ts
$py trend.py r2                                # logs/trend-r2.json
cd -
# Ladder on 8 selection openings, then freeze from the same matches
node research/rl/core/cli.ts ladder --config $x/ladder.config.json --out $x/ladder.json
node $x/select.ts --write specs/final.json    # results/selection.json
# Validation, 12 openings
node $x/evaluate.ts --candidate $x/specs/final.json --baseline $x/specs/baseline.json \
  --opponents $x/specs/intensity.json,$x/specs/low-block.json --split validation --count 12 --out $x/results/validation.json
# Final, 24 openings, once
node $x/evaluate.ts --candidate $x/specs/final.json --baseline $x/specs/baseline.json \
  --opponents $x/specs/intensity.json,$x/specs/low-block.json --split final --count 24 --head-to-head --out $x/results/final.json
cd $x
# After the final: transfer on unused final seeds, shot audit of the same final matches, traces, clips
$py transfer.py specs/final.json 2             # results/transfer.json, seeds 170,001,000 and 170,001,001
$py audit.py specs/final.json 24               # results/audit.json, asserts the final's totals
d=100000000,100000001,100000002                                    # one process per seed and merge_trace.py give the same totals
node trace.ts --home specs/final.json --away specs/intensity.json --seeds $d > logs/trace-final.json
node trace.ts --home specs/final.json --away specs/low-block.json --seeds $d > logs/trace-final-low-block.json
node trace.ts --home specs/baseline.json --away specs/low-block.json --seeds $d > logs/trace-reference-low-block.json
$py scout.py specs/final.json 24 0                                  # shotmap.json
$py scout.py specs/final.json 4 0 specs/low-block.json shotmap-low-block.json
$py scout.py specs/final.json 120 0 specs/intensity.json - 75      # clip scan, first 75 s
$py scout.py specs/final.json 40 0 specs/low-block.json - 75
$py build_results.py                                                # results.json
cd -
node research/rl/core/cli.ts record --media $x/media.json --out artifacts/rl-showcase/01-coach-plan-es/replays
```

## Shared changes

None. Every file this experiment changed is inside `research/rl/experiments/01-coach-plan-es/`. The branch starts from the shared RL tools at `2c16ab1` and changes nothing under `src/`, `tests/` or `research/rl/core`.
