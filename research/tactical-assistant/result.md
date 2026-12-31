# Keep five minutes for diagnosis and test the two real changes first

The [pilot](protocol.md) found a reason to study a longer window for support and line. It did not establish a reliable training target across all changes. Retain all three windows. Use five minutes as a secondary check for the existing decisions, and flag disagreements before generating any labels. Leave press, direct and width in the experiment only.

## Does a longer view help?

This comparison asks whether the sign of the difference between changing and holding agrees with the sign in the next separate period, minutes 5 to 7. A tie contributes half. The same territory, controlled box entries and shots score applies at every horizon, so this tests duration. It does not isolate the change from the earlier goals, shots and turnovers rule.

| Early interval | Original lineup, seven alternatives | Changed lineup, seven alternatives | Accept vs hold only, both groups | No shot by either side | No controlled box visit |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 minute | 46% | 55% | 4/8 | 55/64 | 56/64 |
| 3 minutes | 46% | 32% | 3/8 | 45/64 | 40/64 |
| 5 minutes | 79% | 36% | 6/8 | 37/64 | 30/64 |

Five minutes exposed more attacks. Across all actions it reversed 26 of 56 one-minute comparisons. Its improvement on the original group did not carry over. For accept vs hold alone it rose from 2/4 to 3/4 in each group. Seven of eight proposals were short support and only one was a line drop. None was a restoration. The eight openings are the independent units. The changed group uses different seeds too, so a drop in agreement cannot be attributed to the lineup swap alone.

One counterexample is 1100000002. Accepting the support change gave us seven controlled box visits and two shots in five minutes, compared with two visits and one shot under hold. The next two minutes favored holding. Later play is a check on persistence, not ground truth about the earlier tactical choice. Overlapping runs and a short continuation do not establish full-match value.

## Are more controls worth adding?

Both menus selected accept on the first four seeds. The wider menu therefore gained exactly zero when the frozen choices were compared. The underlying choice itself transferred poorly. Its five-minute score averaged +0.180 against -0.116 for holding on selection and -0.442 against -0.256 on the changed openings. It conceded a goal on 1100000006 where holding conceded none.

After seeing all outcomes, extra actions beat the better of hold and accept on six of eight openings. On the changed group this hindsight margin averaged 0.211 proxy units. It is an upper bound for choosing among these particular replays. A coach only sees the prefix. Lower press won two changed openings, but on 1100000004 it conceded four shots and one goal where accepting conceded neither. Width won no opening. Test a pre-decision rule for reducing pressure or changing passing directness on fresh development seeds before exposing new actions to a model.

## Evidence and limits

The [raw observations](pilot.jsonl) contain all 64 branches, including losses. No seed lacked a proposal. Prefixes matched within every opening. Node 26.15.0 finished collection in about 305 seconds on one shared batch worker. The simulation stayed pinned at 591e3b7f while remote main moved. The first pass-through smoke check used 12-second halves. The strengthened check subsequently verified both fixtures with 120-second halves, including events, commands, score and all frames. The last branch also reproduced exactly with network access disabled. The focused tests passed and the research files typechecked.

This experiment held our choice for seven minutes and left the other coach active. It does not test a sequence of live changes. No model was trained, no final seeds were opened, and no external inference or paid services were used. See [reproduction instructions](README.md).
