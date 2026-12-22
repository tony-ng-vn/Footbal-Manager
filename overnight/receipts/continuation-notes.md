# Removing one 50 ms pause does little for the average receiver

Watch [One decision later](../One%20decision%20later.html) for the crossing that fooled the event count.
It includes two actual branches for each of four passages from three 11v11 games, synchronized from the same states.
The players are shown as overhead markers.
The recorded engine has one front boot per player.

## First check where the slowdown starts

These are all 128 receptions selected by the [prior protocol](after-plan.md) in six 300 s segments, including 83167 and 2201 through 2205.
All 128 were passive contacts.
126 had a receive request on the incoming frame, and two had a chase request.
Each event stream, private self position, issued command and incoming time matched the earlier samples.
See [the plan](continuation-plan.md) and [the aggregate counts](post-score.json).

- At the decision governing contact, 99 of 128 were already below 2 m/s.
  Of the 75 traveling at least 2 m/s twelve decisions earlier, 67 lost over 1 m/s before this decision.
  The first command after the touch therefore cannot explain all the slowing.
- At the first decision after receipt, all 128 had a fresh ball observation.
  94 requested that the player hold to regain balance.
  None of the 128 was marked as recovering from a powered swing.
  That flag alone cannot tell us whether someone ought to gather their balance.
- In the 127 complete records, the median speeds twelve ticks before the contact tick, on it, on the next tick, four, ten and 24 ticks after it were 2.69, 0.44, 0.53, 0.90, 2.01 and 1.77 m/s.
  Each tick lasts 50 ms.
  These are different sample medians.
  The physical touch occurs within the contact tick.
- Restrict to the 98 passages with no intervening pass, shot, turnover or break under the prior definition.
  Of 22 players who never held in the next 24 ticks, 21 still moved less than two metres between 0.2 and 1.2 seconds after contact.
  Among 85 with at least four metres of room at release, 78 also moved less than two metres.
  This does not prove the path remained clear.
- Over those 98 passages 1,645 of 2,352 commands targeted a point under 0.75 m from the body.
  1,221 asked to get behind the ball for a carry.
  Only 11 players struck a carry within 1.2 seconds and 58 never touched the ball again in that time.
  209 commands held position, with a median change of -0.45 m/s in the next tick.
  A count of commands greatly overstates the number of distinct episodes.

## Change exactly one command

The [isolated probe](post-boundary.mjs) bypasses the hold return in src/small-match/player.ts on the first decision after the nominated contact if that branch is reached.
The first three passes per seed were chosen in advance.
No changes were made to the preceding play, perception, follow-up decisions or motor.
Both versions agree on the private observation, the incoming touch and a digest of the prefix including all other players' requests at the decision.
Seven negative controls never entered the branch and agree throughout the following three seconds.
The first changed trial was repeated exactly.

11 of 18 changed, ten to receive and one to chase.
At the next tick their median pairwise position difference was 19.1 mm.
The median paired change in distance between endpoints over the measured second was -5 mm.
Neither version had a changed case in which both runner and ball moved two metres in broadly the same direction and remained within 1.5 m of one another at all six checks.
These eleven are small development examples, with the two other conditions applying in this joint test.
A lack of a clear improvement in them does not establish equivalence.

The first event other than another passive touch by the receiver was their own strike in both versions eight times.
The other three deserve a closer look.

- 83167, Away 6 receives at 6.051451 s.
  The original passes at 7.761865 s, but Home 10 strikes a carry at 7.769880 s, 8.01 ms later.
  Home 9 touches next.
  Without that first hold, Home 10 touches first at 7.542188 s, then Away 6 passes at 7.76850 s and Away 9 touches at 8.38528 s.
  Counting only the first strike or rival touch would actually favor the sequence that lost this pass.
- 83167, Away 3 receives at 18.775314 s.
  Home 7 touches at 19.848435 s only in the original.
  Both receivers eventually strike carries.
  The alternate player covers 1.10 m instead of 0.30 m during the measured second.
  No different player touches in that version during the three seconds after receipt.
- 2203, Away 8 receives at 20.130914 s.
  A pass at 22.693482 s becomes no further recorded touch by anyone inside the comparison window.
  The original pass is itself unresolved at that boundary.
  Neither outcome proves sustained possession.

See [the eighteen paired outcomes](post-boundaries.json) and [the four replay records](post-atlas.json).
The replay exporter reran the two full prefixes of each play and checked every field collected by the probe including the full stream digest.
It preserves 85 frames per branch.
The positions are rounded to millimetres only in the display file.
Markers show sampled poses at 20 Hz.
The solver records separate contact times inside the samples.
A pair of contacts can land between the same two displayed poses.

## What this decides

Do not remove the pause across the game on this evidence.
Test the earlier alignment and the next attempt to get behind the ball separately.
Check the following opponent and teammate actions, with an unresolved category.
The apparent success of a quick pass is especially misleading under pressure.
The comparison does not establish a world frequency, causality beyond these specific forks, or how many metres a real player ought to run.

## Reproduction

The inputs are preserved here.
Use a fresh copy of these receipts when regenerating data.
The scripts refuse to overwrite recorded measurements.
From the clean reviewed fa0d8af checkout with Node 24 and Python 3, set D to this receipts directory.
Use the same single-worker guard as the rest of the experiments.
The commands below show one seed per run to keep the load down.
Remove the six post-*.json.gz and post-boundary-*.json output files only from an otherwise intact fresh copy first, or keep them and run just the two Python checks and final replay command for a read-only validation.

```sh
for s in 83167 2201 2202 2203 2204 2205
do
  node "$D/post.mjs" "$s"
done
python3 -B "$D/post-score.py"
for s in 83167 2201 2202 2203 2204 2205
do
  node "$D/post-boundary.mjs" "$s"
done
python3 -B "$D/post-compare.py"
node "$D/post-atlas.mjs"
```

The first strict command comparison rejected a missing optional aim because the in-memory object can explicitly hold an undefined value that JSON omits.
Only this representation was normalized before comparing the command.
An early summary run also lacked the sys import for its save flag.
The checked outputs here were produced after those reporting fixes.
