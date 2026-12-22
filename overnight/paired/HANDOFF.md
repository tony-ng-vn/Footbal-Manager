# Watch a reception

Open [Watch a reception.html](<Watch a reception.html>) locally with JavaScript enabled.
The page contains its own data and controls and needs no server.
Watch both pairs at 1x before expanding the findings.
Use Arrival, the 40 ms buttons, the slider or quarter speed to compare what happens after the pass.
The ring marks the receiver and the white dot follows the recorded ball.

## Decision

Keep this as a local viewing aid for the original 11v11 match.
No game action, controller or physical law changed.
The next decision is whether a human judge sees a convincing difference in the first pair once they account for the closer simulated opponent.
The second pair illustrates why moving only a short distance need not be a mistake.

| Pair | Recorded pass | Original simulation | Receiver displacement, real and simulated |
| --- | --- | --- | --- |
| On the run | Game 1, row 974, frame 78238, Home 12 | Seed 2201, Away 6, tick 121, 6.050787 s | 3.77 m and 1.56 m |
| Moving slowly | Game 1, row 1156, frame 94160, Away 17 | Seed 2201, Home 5, tick 283, 14.174441 s | 0.78 m and 0.36 m |

Displacement is the straight distance between the receiver's positions at +0.20 and +1.20 seconds.
In pair 1 the real CHALLENGE (TACKLE-WON) label occurs at +1.08 s and the simulated receiver touches the ball again at +0.451 s.
The nearest opponent at arrival was 3.20 m away in the recording and 1.30 m away in the simulation.
In pair 2 the real receiver starts another PASS at +0.68 s.
The simulation records two more touches and a strike at +1.172 s with a chase request.
The strike alone does not establish a completed pass.

## How the pairs were chosen

[Protocol](protocol.md) and [selection](selection.json) record the rule and the ranked candidates before the paired outcomes were inspected.
The existing short-pass study supplied 22 completed deliveries from the original 300 seconds of seed 2201.
An independent pass through the events confirmed these were the first two open-play deliveries to another teammate lasting at least 0.8 s.
Their conditions already provided a running and a slow receiver.
No other seed or outcome selection was needed.

The two [Metrica Sports sample games](https://github.com/metrica-sports/sample-data/tree/e706dd506b360d69d9d123d5b8026e7294b13996) supplied 1,297 open labelled passes after the initial filters.
We retained 254 of 600 from game 1 and 299 of 697 from game 2.
The incoming screen excluded 724 for travel, 19 for ball jumps and one for a receiver jump.
Measure the ball chord and mean speed through -0.12 s, player speed between -0.60 and -0.20 s, closest opponent at release and unsigned approach angle.
The limits on differences were 2.5 m, 2 m/s, 1.25 m/s, 3.5 m and 35 degrees.
Omit the angle if both receivers move below 1 m/s.
Rank eligible unused controls by the sum of squared differences divided by their corresponding squared limits.
The nearest of 11 and 10 candidates respectively came from game 1.
Reducing all limits by 20 percent left two and seven candidates with the same winners.
See [game 1](pilot-1.json) and [game 2](pilot-2.json) for separate rankings.
Neither subsequent actions nor measured movement entered the ranking.
The earlier aggregate studies were already known, and there is no independent population estimate here.

## What the pictures mean

Each screen runs from -1.40 to +1.20 s at the same scale.
The real zero is the end frame of a native PASS tag at 25 Hz.
The simulation uses the actual first teammate contact within a 120 Hz physical step, with player snapshots at 20 Hz.
The real tag can be early or late.
Shifting the simulated approach window 80 ms earlier moves pair 2 from 0.983 to 1.173 m/s, across the slow cutoff.
Both views rotate the incoming pass to the right and reflect the entire scene if necessary to align the approach.
The 105 by 68 m ground projection shows no height or boot position.
The dots are enlarged, and the nearest opponent uses all 11 even outside the crop.
The ball uses the two checked tracking columns or the simulation ball and its actual contact coordinates.
The first recorded ball remained within 0.164 m of the player centre at the sampled points in the measured second.
The provider may have processed those tracks together.
Proximity cannot establish control, intent or the precise time of a real touch.

## Verification and limitations

- The independent replay matched the stored event digest for all 616 events, 67d20327fc809b9ea3ad8f223d9b3ae573149c5e172033ba447693cbf4fe8692.
- [Source checks](source-checks.json) matched all 5,434 player positions, 247 native ball samples and eight additional contact points.
  All 36 missing-data, discontinuity and break injections stopped the usable interval or rejected the input.
  Reflection, translation, reversed candidates, poisoned outcomes and pre-touch access guards passed.
  Receiver displacement agreed with the earlier study within 0.000000001 m.
- [Geometry](geometry.json) includes both 80 ms shifts, event labels and the complete windows.
  The first export failed on a field name and was corrected before writing the page.
  A filled receiver disk initially obscured an opponent centre at 40 of 261 sampled times.
  Moving the halo behind the players reduced this count to zero without relocating the dots.
- [Player checks](player-checks.json) ran the inline page code in a Node DOM substitute at 261 instants per pair.
  They checked 24,012 SVG centres, play, pause, replay, speed, step, scrub, bounds, keyboard, looping, visibility changes and pair switching.
  No browser, GPU or server was started.
  Actual browser layout, animation smoothness and human interpretation remain unverified.
- [Feedback](feedback.json) contains eight rounds.
  [Reproduction](reproduction.json) contains source hashes and patch checks.
  The final page reproduced byte for byte in verification mode.
  The [source patch](paired.patch) passed a strict apply check against a private index at the reviewed base, a reverse check and a byte comparison of all 12 applied files.
  It contains no recorded tracks, installation, generated page, personal paths or runtime changes.
  Keep the standalone page and its embedded local excerpts private.

## Checkout and timing

The assigned checkout is $EXPERIMENT_CHECKOUT.
The branch is t3/football-55-watch-a-reception-beside at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The source is confined to research/phase1/paired, with ignored local intermediates in artifacts/paired.
The existing .entire directory was left alone.
The coordination branch was checked read-only at 38e33b92d94c68ce96c3c90715a6892daf056bcf.
No unanswered order was addressed to the local paired assignment.
There was no commit, upload, publication or remote write.

Work began at 13:09 UTC on 22 December 2026.
The clock advanced from 13:34 to 15:28 UTC across the last build, past the original 13:43 stop.
After the user requested continuation, only verification and handoff resumed.
[Admitted batches](cpu.jsonl) logged 8.85 CPU seconds through closeout, excluding the queue and final manifest verification.
Every logged batch took less than three seconds after admission.
The budget was 55 CPU seconds with batches below 12 seconds.
The [batch wrapper](batch.sh) and [budget logger](budget.py) document the shared single-slot method.

## Reproduction

Run from the assigned checkout with the recorded local inputs, Node 26.15.0 as tested, Python 3 and the existing limiter.
The patch is already present as uncommitted source in this checkout.
On an unmodified reviewed base without this source, first check and apply paired.patch with git apply.
For a later authorized verification, use an empty ignored directory to preserve the handoff and its hashes.
The following commands use only the original local sources and one admitted job at a time.

```sh
set -eu
B=$PHASE1
P="$B/paired"
R="$B/receipts"
M=/tmp/fmreview/real
S=research/phase1/paired
mkdir -p artifacts/paired
A=$(mktemp -d artifacts/paired/rebuild.XXXXXX)
O="$A/output"
mkdir "$O"
cp "$P/protocol.md" "$O/protocol.md"
paired_check() {
  "$HOME/.local/bin/agent-process" run --name phase1-paired-recheck --ttl 300 -- python3 -B "$B/slot.py" "$@"
}
paired_check node --single-threaded "$S/capture.mjs" "$R" "$A" 2201
for game in 1 2 freeze
do
  paired_check node --single-threaded "$S/choose.mjs" "$R" "$M" "$A" "$O" "$game" 2201
done
paired_check cmp "$P/selection.json" "$O/selection.json"
paired_check node --single-threaded "$S/measure.mjs" "$R" "$M" "$A" "$O"
paired_check node --single-threaded "$S/build.mjs" "$R" "$M" "$A" "$O"
paired_check cmp "$P/Watch a reception.html" "$O/Watch a reception.html"
paired_check node --single-threaded "$S/test-source.mjs" "$R" "$M" "$A" "$O"
paired_check node --single-threaded "$S/test-player.mjs" "$O"
(cd "$P" && paired_check shasum -a 256 -c SHA256SUMS)
```

The six Metrica inputs are checked against the archived Git object IDs and SHA-256 values.
The original local receipts, including the previous after-study measurements, are required for the independent tests.
The viewer itself requires only the HTML file.
