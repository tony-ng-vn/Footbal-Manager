# Does exchanging one instruction move the attack?

This follows the [whole-plan test](crossover-notes.md) and the ongoing [eight-way split](formation-plan.md).
The first three seeds in the split make the numerical settings a useful suspect.
They cannot be used to confirm this test.
The engine source, scorer and five values stay frozen from the eight-way split.
The original pair of plans specifies two correlated levels of each setting.
This is a reciprocal exchange of inputs, so the effect on an isolated team remains unknown.

## Decision rules drawn before opening the new games

Use four new seed numbers 9898100, 9898101, 9898102 and 9898103 on Joint.
For every seed run 000 and 001 and also 110 and 111.
The second pair reverses the role instructions and the kickoff positions so that both are held against the original assignment.
For each comparison record the change in home minus away shots and open-play strikes inside the opponent's box.
Use forward locations relative to the correct attacking end of each half.
Also record different visits to the box, teammate arrivals in the box, shots in each half, pass attempts, first opposing touches and scores.
Count a visit once until contact outside the area, another area, four seconds with no physical touch or play stops.
The visit is attached to an attacking contact, not possession.
An immediate defensive touch in that box alone does not end the visit.

Measure each single exchange against the 000 case with the original assignments and AI coaches.
Use W for width (1.04 and 1), L for line (1 and 3 m), P for press (0.64 and 0.86), D for directness (0.32 and 0.65) and S for support (1 and 0 m).
Keep the other four settings, kickoff and roles unchanged.
The baseline and switched assignments must be equal outside the two fields.
Require both sides' kickoff stances to be unchanged.
Use a no-change input under the new wrapper (000Z on 83167) as a negative control and compare to the historical full Joint run.
A rewritten fixture must pass code and roster checks and a complete match before opening results.

Rank the five exchanges by the number of seeds with both outcomes moving in the same direction as the full swap (positive change in both home margins).
Break ties with the median change in the shot margin, then the median change in the box strike margin, then use W L P D S order.
A useful candidate must show both positive margins of change on at least three seeds.
For a signal across four seeds also report how many actual home leads occur, because a margin improvement may still leave a lopsided match.
A significant-looking extreme after five comparisons could be selection.
With no candidate, retain the finding for the group only and inspect how the instructions interact.
Do not infer statistical significance, a universal best style, or that any one knob alone explains a complex effect.

## Challenge

If the group comparison survives all four seeds in both geometries, challenge the first qualifying candidate, if any, in two different settings contexts on reversed role and kickoff assignments with fresh starts.
Use new 9898104 through 9898107 for 110, 110 plus this exchange, 111, and 111 with only this exchange undone.
This also separates an isolated change from the same change given the other four exchanges.
Never substitute additional data to improve a weak effect.
Report the point-by-point changes across the four independent seeds in both contexts.
For a repeatable direction require at least three of four strictly positive paired changes in both outcomes for both contexts.
Call it unresolved otherwise.
In the absence of a qualifying single exchange, a reciprocal pair can be investigated only as a separately declared exploratory analysis.

Use existing short resource checks before each single-thread job.
Keep the original measurements and every failure.
Stop if the Mac is under pressure or the morning verification window would be threatened.
