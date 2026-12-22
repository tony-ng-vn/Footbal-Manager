# The running strike is a narrow test of a touch

Keep the slow incoming pass as a repeatable contact test.
Add a quicker pass coming across the runner and a pass moving into the same lane as the runner.
Do not tune the game to reproduce these counts.

## The check

For each completed pass compare the direction and distance travelled by the receiver and the ball from 0.60 to 0.20 s before arrival.
Only the directions of travel are measured.
The comparison says nothing about which way the hips, head or eyes pointed.
Speed is displacement divided by 0.40 s.
Call the motion slow below 1 m/s, opposite or following within 30 degrees, otherwise oblique.
A generous match to the existing drill requires opposite direction, player 2 to 4 m/s and ball 1 to 5 m/s.
The broad check allows 45 degrees, player 1 to 5 m/s and ball 0.5 to 7 m/s.

| Source | Eligible | Slow | Opposite | Following | Oblique | Fits drill | Broad | Median ball m/s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Metrica Sports game 1](arrival-tracked1.json) | 600 | 91 | 69 | 116 | 324 | 0 | 6 | 11.77 |
| [Metrica Sports game 2](arrival-tracked2.json) | 695 | 115 | 84 | 122 | 374 | 1 | 10 | 11.48 |
| [Six match openings](arrival-all.json) | 230 | 21 | 111 | 5 | 93 | 4 | 65 | 6.85 |
| [Ends reversed](arrival-all-flip.json) | 244 | 16 | 115 | 4 | 109 | 3 | 79 | 6.66 |
| [Whole plans exchanged](arrival-all-swap.json) | 209 | 17 | 97 | 0 | 95 | 3 | 67 | 6.82 |
| [Straight-run lab](arrival-lab.json) | 160 | 0 | 160 | 0 | 0 | 160 | 160 | 2.75 |

The two [Metrica Sports samples](https://github.com/metrica-sports/sample-data/tree/e706dd506b360d69d9d123d5b8026e7294b13996) are the only real games here.
The simulation sample is the first 300 s for each seed, 83167 and 2201 through 2205.
All 18 engine runs reproduced their archived event sequences byte for byte after JSON serialization.
Repeated seeds, left and right mirrors and passes from a single match are dependent.
The lab was designed for a specific challenge.
Of 192 original deliveries to the private controller, 160 had a recorded first hit on both mirrors and 32 on neither.
This includes ordinary stride impacts and does not imply that 160 strikes succeeded.
Both mirrors were reproduced and rescored, then only the right mirror was counted.
There is no passer in the lab.
The lab interval starts with a rolling ball at the start of the run.
Only 50 of those 160 have at least 0.8 s of travel before contact.
All 50 match the same broad and regular screens.
No lab delivery in the comparison is an 8 to 16 m pass.

## A result less dependent on ball speed

Receiver and ball moved the same way on 238 of 1,295 tracked passes, versus 5 of 230 in our openings.
The earlier and later windows each have the same count of five.
The two real counts total 243 and 230 in those windows.
This does not establish that the same five events kept the same classification.
Even in the first five minutes of each real game the [independent recount](arrival-recount.json) found 16 of 87 along the same direction and 8 of 87 opposite.
The same two comparisons in our original openings are 5 and 111 of 230.
The opposite fraction falls to 61 of 230 when the simulated window ends roughly a tenth of a second before the touch.
Players can brake abruptly before impact.
Within 8 to 16 m, 115 of 608 tracked and 69 of 135 simulated arrivals go in opposite directions.
The median speeds of the ball there are 10.75 and 10.38 m/s in the two tracked games, and 7.01 m/s in our sample.

## Sources and limits

The [plan](arrival-plan.md) specifies the duration, tracking, angle and speed cuts.
A labelled Metrica pass has a named recipient.
A game pass must physically meet a teammate first without an interruption.
This conditions both measurements on arrivals and filters out many bad ideas and missed contacts.
An unlabelled aerial pass is possible.
The simulated frame is at or before the fractional touch, up to 50 ms early.
The separate arrival distance quality check uses that same frame.
Two tracked receipts failed the 2 m check in the second game.
One simulated receipt failed the speed screen in the six originals.
Removing the distance check changes the second real denominator to 697, with the same one match to the drill.
Dropping the ball speed requirement still leaves just 73 of 1,295 moving opposite at the runner speed of the drill.

In 898 of 1,295 tracked windows every single-frame ball velocity was within 0.05 m/s of the window value.
Interpolation is plausible.
Never use these data to estimate instantaneous impact speed, spin, friction or acceleration.
Replacing the tracked velocity with the complete event chord yields zero fits and 12 broad fits across the two games.
The large difference survives that limitation.
No exact timing or speed number here is a player target.

## How to reproduce

- The [input list](arrival-input.json) gives exact git objects and file paths.
  Check out the two event CSVs as arrival-events-1.csv and arrival-events-2.csv in a fresh receipts folder.
  Read the four matching tracking files at /tmp/fmreview/real/met_N_Team.csv.
  Keep the original validation input list.
  [arrival-tracks.py](arrival-tracks.py) checks each git blob and the previous four SHA-256 digests.
- Run [arrival-tests.py](arrival-tests.py), then [arrival-tracks.py](arrival-tracks.py) for 1 and 2 and [arrival-recount.py](arrival-recount.py).
  The recount uses time fields, jersey columns and a dot product.
  Its direction bins and both combined screens agree on the full and short panels.
  The first synthetic rotation check caught a rotated path with an unrotated chord in the test.
  All synthetic cases pass with a consistent coordinate change.
- [arrival-match.py](arrival-match.py) and [arrival-match.mjs](arrival-match.mjs) use Node 24 in the original fa0d8af snapshot with the historical raw.zip, reference24.jsonl, [tempo.py](tempo.py) and [retention.py](retention.py).
  Invoke the Python file with seed and base, flip or swap, followed by all in place of the seed.
  [arrival-lab.py](arrival-lab.py) takes the path with [timing.patch](../timing/timing.patch) applied.
  Its [reader](arrival-lab.mjs) uses the original archived scores as assertions and the existing Three.js import hook.
  All active computations ran with the project's one-job limiter.
  Outputs use exclusive create.
  Copy the scripts to a new output folder for a rerun.

## Next action

On a paired delivery change only the velocity across the receiver.
Independently change forward speed on the same angle.
Offer one continuation into space, a credible pressure and a miss.
Record sight, turn request, support, exact first contact and whether either player can act on the second ball.
Treat an inability to arrive as a result.
The [FIFA Training Centre exercise on directing the first touch](https://www.fifatrainingcentre.com/en/practice/elite-sessions/in-possession/directing-the-ball-with-the-first-touch.php) suggests checking how a player's orientation opens a passing lane.
This is a hypothesis about behavior, separate from the position measurements above.
