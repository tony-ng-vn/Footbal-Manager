# Counting motor steps once

The branch observer splits the incoming ball at the archived instant, then continues under the final issued command.
The two pieces of that one motor step share their boot endpoints.
The original summary counted both pieces as complete 120 Hz intervals without an anchor.
[The check](results/corrections.json) enumerates all four affected values and compares every other field on the original five reports.
The longest consecutive unanchored run in the repeated request is 60 right endpoints, equivalent to 500 ms, in the retry, clock and timing files.
For the last single request at decision 110 it is 62 endpoints, equivalent to 516.667 ms.
Do not treat the count as exact airborne duration, especially on the final truncated step.
All original times, input hashes, speeds, clearances, decisions and support findings survived.
The baseline and original single request are byte-equivalent at the JSON value level.
The audit had already deduplicated those intervals independently.

The initial release check assumed all 231 pairs would separate under full-player axis-aligned boxes.
[The failed check](checks/arm-crossing.txt) records why that assertion was too strong.
230 pairs separate directly and the two number 9 boxes need a finer test.
The independent mesh study provides that refinement.
A loose box overlap alone never counts as a player impact.
