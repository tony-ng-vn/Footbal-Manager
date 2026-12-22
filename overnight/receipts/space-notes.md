# Does the receiver come back because somebody is close?

There is a mismatch even on passes to a player with room.
It does not follow that waiting is safe.
In [the filmed example](<../watch/Player Lab - Baseline.mp4>) Home 10 is already closing.
Home 10 is 8.19 m from Away 6 at tick 94, 4.05 m at tick 111 and 1.30 m at tick 121.
Away 6 receives the ball, then releases it to Away 9 before Home 10 wins it.
See the [positions](space-episode.json) recorded before the touch and the [original film notes](../watch/HANDOFF.md).

## Compare the same rule

We counted when a receiver moved at least 1 m toward the passer along the direction of the delivered pass.
These are counts of completed passages meeting the [original conditions](room-notes.md), 8 through 16 m and 6 through 14 m/s on average.
Space means at least 4 m to the nearest observed defender at release.
The last column also excludes a receiver already returning at 1 m/s or more during the preceding 400 ms.
Both real games are anonymized [Metrica Sports tracking samples](https://github.com/metrica-sports/sample-data/tree/e706dd506b360d69d9d123d5b8026e7294b13996).
Each simulation entry uses the same six seeds and their first 300 seconds, separately for each condition.

| Source | All | Space | Space and not already coming back |
| --- | ---: | ---: | ---: |
| Tracking game 1 | 71/229 | 64/206 | 9/138 |
| Tracking game 2 | 84/270 | 72/233 | 10/157 |
| Original | 101/128 | 89/111 | 73/95 |
| Ends reversed | 94/133 | 83/116 | 73/104 |
| Plans exchanged | 83/115 | 75/104 | 65/93 |

The difference for initially unmarked players recurs under the [predeclared rule](space-plan.md).
It appears on all six original seeds separately.
The side and plan variants are dependent checks.
All rows include both teams and eleven observed opposing players.

## Ways this could be misleading

- Requiring a return of at least 2 m reduces the difference with space to 29/111 versus 73/439, or about 26% versus 17%.
  Among those not already coming back the same challenge gives 22/95 versus 3/295.
  Many returns are short.
- If nobody is within the central 2 m corridor radius at release and there is space, 84/102 versus 124/389 come back.
  Restricting instead to the nearest opponent closing at less than 1 m/s over the prior 400 ms gives 55/69 versus 88/288.
  Neither screen includes future opponent movement or access to the ball.
- With space, projecting along the tracked ball rather than the recorded pass events gives 89/111 versus 135/439.
  Shifting the initial receiver position one source frame earlier yields 88/111 versus 139/439.
- Matching the original on coarsely grouped player direction and speed along the pass line, space, pass length and speed retains 119 simulation and 311 real examples in 11 common groups.
  The raw return counts are 93/119 and 84/311.
  Weighting the real groups by the number of simulated receipts gives about 19% compared with 78% in the retained simulated sample.
  This is sensitive to small groups, the chosen bins and the mix of situations.
  It cannot remove selection bias.
- The comparison conditions on completions, includes groupings from only two observed games, rounds at different frame rates, lacks body orientation and does not distinguish every airborne pass.
  Some observed ball tracks may have been interpolated.
  A high share of returns is a symptom to investigate.
  Rewarding a player for running forward or forbidding him to come back would prescribe the outcome.
  Test what he can see and physically reach and what the opponent can do next.

The earlier [Home 7 example](<../The pass to 7.html>) illustrates a causal calculation, but its 17.75 m pass lies outside this table.
The measured first movement is not a measure of how long a player retains the ball or when he intended to start a run.

## Audit

[Raw summary](space-result.json) includes all distance bands, each game variant and the individual common groups.
[Second calculation](space-second.json) uses a different geometric identity and directly recounts the event and tracking files.
Both methods agreed on the counts.
All 18 replayed event prefixes agreed with the archived digests.
The rerun checked the receiving player's positions against the prior decision streams.
An independent opening checked Home 10 and Away 6 against the witness.
The second game uses a space inside one exported player's label.
The first attempt on game 2 stopped before writing a result.
Both readers now cross-check the numeric identifiers, and the revised first reader reproduced game 1 unchanged.

From the clean reviewed branch with Node 24, the existing source layout and an empty results destination, use the single CPU limiter described in [the resource note](../LOW-LOAD.md).
Use a fresh copy of the evidence when regenerating, since these commands intentionally refuse to overwrite results.

1. Run [spacecalc.py](spacecalc.py) and [space-track.py](space-track.py) for 1 and 2.
   The latter reads matching tracking CSVs from /tmp/fmreview/real and the [original event references](arrival-input.json).
2. Run [space-match.py](space-match.py) for base, flip and swap, each in groups of at most three seeds, covering 83167 and 2201 through 2205.
   It invokes [space-frames.mjs](space-frames.mjs) on the unmodified match.
3. Run [space-episode.mjs](space-episode.mjs), then [space-score.py](space-score.py) and [space-second.py](space-second.py).
   The last two accept --verify on the existing files.
   The independent reader reuses the simulated opponent distance except on the filmed case.
   Its separate real-data calculation reads distances directly.
