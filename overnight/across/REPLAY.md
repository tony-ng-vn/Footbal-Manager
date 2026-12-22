# Reading the recorded runner

These are complete, headless single-runner recordings of two seconds each.
They were selected for explanation after measurement.
Do not use their frequencies to estimate success.
No shot was composed, rendered, smoothed or corrected.
The source [index](replay/index.json) lists one-based line numbers, actor choices, exact event times, side, interpolated phase, cutoffs and paired path hashes.
The four additional validation recordings have a separate [index](replay/lift-index.json).

## Start with these comparisons

| File | Lines | Purpose |
| --- | --- | --- |
| [Fresh starts](replay/fresh.jsonl.gz) | 1-3 | On 9883509, stride misses, reserve sends the ball forward, and guard brushes it backwards with the heel. |
| [Later contact](replay/second.jsonl.gz) | 1-4 | The passive and clock arms share the first impulse on phase22, on each foot. Only the committed run returns. |
| [Later contact](replay/second.jsonl.gz) | 5-6 | Moving the original launch by 10 mm in X removes the right-side second strike and first support. |
| [Later contact](replay/second.jsonl.gz) | 7-8 | Two contacts 188 ms apart lack the necessary first plant. |
| [Examples](replay/examples.jsonl.gz) | 1-4 | Archived reference with original and stride on both sides. |
| [Examples](replay/examples.jsonl.gz) | 5-10 | The right cross needs the earlier swing. The inside line needs the later swing. |
| [Examples](replay/examples.jsonl.gz) | 11-13 | Stationary touch, then a late residual entry on stride and an active swing on that following delivery. |
| [Examples](replay/examples.jsonl.gz) | 14-17 | Keep the physical input and remove a capture before or after the decision. |
| [Examples](replay/examples.jsonl.gz) | 18-19 | Unselected outcome on the tracking-derived start. Both paths miss. |
| [Fresh starts](replay/fresh.jsonl.gz) | 4-9 | The two lost clock comparisons on fresh crosses, with the same ball and passive paths. |
| [Fresh starts](replay/fresh.jsonl.gz) | 10-14 | Compare fast and slow releases on the same 9883618 lane. |
| [Fresh starts](replay/fresh.jsonl.gz) | 15-21 | Unseen approach with a limb cutoff, an incidental gain and a driven gain over stride. |
| [Plant lift](replay/lift.jsonl.gz) | 1-4 | Both mirrors of 9883414 under ordinary stride and reserve. Check oppositeSupport.floor at frames 104-107. |

A physical recording contains only achieved movement and the original ball path.
The anchor diagnostics that combine hypothetical pose inputs are in a separate file and never appear here.

## Reading a clip

Inflate the gzip file as UTF-8 and parse one JSON document per line.
The schema is across/1.
The matching ordinary stride always uses the same panel, key and anatomical side.
Use the name to find the measured row in the correspondingly named panel file.
For example, cross/9883509/Right/reserve belongs to [cross.jsonl.gz](cross.jsonl.gz).
The digest covers the live frame and hit arrays before replacing repeated plant objects by IDs.

The [existing time reader](../encounter/REPLAY.md) works with these fields.
The original seek.mjs from that project is a pure 53-line reader.
Use it directly when available to the rendering owner.
The check here loads only that exact hash-verified function in memory from the archive, with no additional patch applied.
It does not require the other project's actor, controller or simulation.
The verified interface is seek(clip, seconds).
Extra raw output after a cutoff is available only with its third argument true.

    import { readFileSync } from 'node:fs'
    import { gunzipSync } from 'node:zlib'

    const file = process.argv[2]
    const rows = gunzipSync(readFileSync(file)).toString('utf8').trim().split('\n')
    const clips = rows.map(row => JSON.parse(row))
    const target = clips.find(c => c.name === 'phase2.7/phase22/Right/clock')
    console.log(target.hits.map(h => [h.time, h.side, h.part, h.outgoing.velocity]))

Pass replay/second.jsonl.gz as the file to this snippet.
The stored action and command are already resolved.
Never replay a decision, run a new detector, move a foot to the ball or apply a second impulse.

## Fields and conventions

- The world pitch uses x forward and y lateral in metres, with z up.
  Each trial is in local pitch coordinates.
  To put translated test lanes on the same pitch, add start.origin to every world x once, including anchors and the ball.
  Use no additional sign flip for Left.
- Each frame contains an integer k, a ball and one entry in poses.
  Index zero in players and poses is the same footballer.
  Both boots are present, in Left then Right order.
  Use players[0].config.side for the chosen swing leg and the side on each hit for the actual striking leg.
- Frame time is k / 120.
  There are 241 frame endpoints, 240 physical intervals and 40 observations at 20 Hz.
  The ball centre in Three coordinates is (x, z + 0.11, y).
  Use the recorded bottom position for motion calculations.
  Velocity is m/s and spin is rad/s.
  A textured panel orientation is outside this laboratory.
- Each root has x, y, vx, vy, speed, facing, turnRate, acceleration, phase, cadence, idle, kick, end and action weights.
  Use the supplied pose and side with the original Animator and no target ball.
  Swing means that the request was admitted.
  Its continuing flag alone does not identify an active contact.
  Check the recorded kick weight and the applied side and part.
- Each boot has world ankle, toe and heel points, yaw, clearance and a plant ID or null.
  ID zero is valid.
  Restore plant identity from players[0].anchors when needed.
  A marker in pitch coordinates becomes (x, z, y) in Three.
  The toe and heel proxy radius is 55 mm.
- Sightings contain only local XY and age in seconds.
  Capture time is the delivery time minus age.
  Later observations remain in the record after exit for the sensory comparison.
  The decision function has stopped.
- The strike time is (k + fraction) / 120.
  The equality k = 6 * tick + substep holds.
  Use the incident ball up to the split and outgoing at the split.
  Interpolate from outgoing to the next frame only on the residual interval.
  The two positions agree at the impulse but velocity and spin can jump.
  Never interpolate directly across the split.
  The verified.events entries also include phase interpolated across wrap at that instant.
- For a clip with invalid set, use only times strictly before credibleUntil for physical interpretation.
  Mark the problem and stop at the boundary.
  The remaining frames are kept for diagnosis.
  A limb envelope is conservative and does not impart any impulse.
  For a clean recording, the last sample at 2.0 s is valid.
  No pose or trajectory is extrapolated.
- The historical firstPhase and secondPhase fields under measure refer to the beginning of the impact step.
  The matching raw paths include signed shoe clearance and the short and long material diagnostics.
  The versioned event index stores the phase at the fractional hit.
  On a miss, skinMm is read on the nearest proxy at its minimum, not a search over all skinned geometry and times.

## Verified here

The [reverse time check](replay-check.txt) recovered 12,532 endpoints and 40 impacts across 52 recordings, including 30 non-passive comparisons and their 22 passive controls.
It checked 8,270 anchored boot samples, 1,612 delivered observations and 256 decisions.
Five recordings had an early cutoff.
One raw impact lay after its cutoff and was rejected by default playback.
The [capture check](clip-check.txt) and [additional lift check](lift.txt) matched the stored physical digests and split states.
There was no rendering, browser, opponent, human timing measurement or live match integration.
