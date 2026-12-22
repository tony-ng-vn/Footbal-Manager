# The separate negative-depth case reaches a real squad decision

Both versions miss the supplied check in either direction.
I also reproduced a missed check and three false checks per direction with an unchanged reference eight.
These are constructed 22-player observations.
The experiment establishes reachability through normal sensing and role logic.
It does not establish that a match from kickoff naturally produces these exact inputs.

## Supplied case

I used the possession back, home-2, with attack and defence depth both set to -0.02.
I kept the other plan values and the full roster.
The actual private and geometric lines both read 0.7555999999999999 m.
The forward ball position was -0.36 m, the slide was 0.54, the plan shift was 1 m and the half length was 52.5 m.
The rounded position equalled the margin.
The exact residual of these binary inputs was +3.4186542485770133e-17 m.
Both versions returned the ordinary support request.
Moving the second-last defender to the next smaller binary value left the exact sign positive but changed the target by 1.4 m in both versions.

## Unchanged reference plan

I used the intensity eight, away-8, without changing the plan, role or ability.
The ordinary first observation of uncontested control gave a weight of 0.5625 and a depth of -0.026874999999999982.
The initial test at -0.36 m gave no discrepancy on any of its three lines.
I kept this control.
I moved the ball and nearby teammate together by 1 through 30 cm either way.
Each of the 61 positions used the rounded boundary and its two neighboring binary values.
The role had zero support adjustment and no local passing offer.
The tested lines agreed with the full set of defenders.
All 183 selected cases per direction produced identical decisions on both versions.

| Forward ball (m) | Perceived line (m) | Exact excess (m) | Both decisions |
| ---: | ---: | ---: | --- |
| -0.51 | 2.232062500000001 | +4.44089209850063e-19 | Missed check |
| -0.47 | 2.260062500000001 | -1.332267629550189e-18 | False check |
| -0.17 | 2.470062500000001 | -6.328271240363392e-18 | False check |
| -0.66 | 2.127062500000001 | -2.6201263381153693e-17 | False check |

For example, ball -0.51 m and lines 2.2320625000000005 and 2.232062500000001 m both really exceed the margin.
The observed target gap between the two decisions was 1.3999999999999995 m.
The ordinary squad brain returned the same intent as each version of its support function on the recorded belief.
The independent Python fraction calculation agreed with all 372 exact signs across the two directions and both cases.

## Scope

This path has no forward compression.
The two versions use the same rounded comparison for a negative depth.
A separate experiment could evaluate the strict sign of d H + a - R for such a slot, including the same signed duty adjustments and inversion mean.
It should start with these failing inputs and look for naturally occurring exposure before integration.
No controller code or frozen evaluation file was changed for this challenge.

The [prospective addendum](NEGATIVE-PLAN.md) records the selection rule.
The [observations](supplement/negative.json) include the trial inputs, selected targets and adjacent lines.
The [independent signs](supplement/negative-signs.json) list every discrepancy.
The last group of the [replay](replay.sh) reproduces these results separately.
