# Does the corrected run help a receiver reach a pressured pass?

**No extra first touches were observed.**
Across 14 changed movements on identical kicks, home-9 reached six passes first under either comparison.
Away-6 intercepted the other eight both ways.
In each arm home-9 made a fresh, powered play within 1.5 s of receipt in two cases.
There were no gains or losses in either primary outcome.
Those 14 comparisons came from just four constructed openings, each repeated across plans or ends.
They cannot establish a general benefit or full-match safety.

**Keep the correction as a mechanical candidate and test the next release separately.**
After a successful reception, the first different player to touch the ball was a teammate in two old runs and six corrected runs.
That exploratory difference came from two openings, each mirrored.
There were also four additional later body collisions, all on one opening.
A fresh study should decide in advance how to score the next actor, opposing control and collisions, with a defender still close at reception.
Keep failed requests, early interceptions and unobserved rivals in that study.
Do not use the present examples as independent confirmation.

## What closed the gap

The original mechanical probe looked one decision ahead.
Here the runner's body and boot first moved differently after 8.33 ms and the body positions differed by 1.22 to 2.62 cm after 50 ms.
The ball had not yet been kicked.
The directed strike came 0.278 to 0.349 s after the comparison.
The six receptions occurred about one second after release.
All eight intercepted balls were taken well before the runner's boot was close enough.
The nearest rival at the six arrivals was 3.25 to 4.90 m away on the last decision, despite genuine visible pressure when the order changed.

The [continuous kickoff replay](detail.json) shows that closer pressure is possible.
On development 9898367, away-10's first qualifying request expired.
A new choice at tick 216 actually produced a pass.
Away-9 saw three rivals approaching at the support decision, tick 218.
On the last decision before receipt the closest rival, home-10, was 0.9002 m away and absent from that private view.
Both paths produced the same receiver, a collision with home-10, control at 12.925 s and a pass to away-6.
The correction advanced the first touch by just 0.215 microseconds.
This is a retrospective example.
The four fresh ordinary kickoffs gave zero qualifying decisions in 81 active request observations and 120 post-strike observations.

In the [earlier rolling case](rolling.json) the pass was already moving forward at 10.035 m/s when the runner estimated 2.915 m/s.
He still made a support decision, moved differently by 1.31 cm at 50 ms and switched to receive.
Away-6 intercepted at exactly 0.610589 s on both paths.
The fresh late-kick group had zero eligible decisions in 146 post-strike observations.
The overlap is narrow even when a ball is actually travelling.

## Study and limitations

Only the runner's private comparison with the one metre tactical margin changed, once, before any local offer override.
Every other Joint decision, private forecast, contact rule and physical constraint remained common.
The comparison used the base support implementation to verify the old intent and phase on detached copies of the same private inputs.
Uninterrupted replays checked all prior states, the other players' commands, private information, actual swing onset and the physical strike.
No receiver or contact was assigned.

The primary group was 36 seeded live constructions under two plans and two directions.
These are artificial openings with an independent stopped ball, empty sight histories and an approaching passer.
All 22 players then acted freely for five seconds.
A remote keeper's expired administrative restart supplies a last team for the exit rule.
No synthetic touch enters the event stream.
There were 84 carries and 60 passes.
Of 150 false checks during active requests, offers masked 122.
Eighteen starts met the two-sighting and closing requirement.
Four changed only an explanation.
The 14 movement changes all retained the original pass request and identical delivery.

Control by 1.5 s went from four to six.
New actions by 2 s also went from four to six.
Both differences came from the same mirrored 9898429 reference start.
All six receivers eventually acted both ways within the observation.
The predeclared 1.5 s action result stayed two to two.
A separate earlier apparent gain led to an opponent strike and control.
The [historical 9860124 counterexample](historical-9860124.json) is preserved separately from prior 2v1 records.
It was never simulated here.

## Evidence and checks

- [Detailed counts and adverse cases](FINDINGS.md) cover both opponents, reversed ends, timings, the loss of opportunity and the later actor changes.
- [Protocol](PROTOCOL.md), [frozen rules](PANEL.md), [seal](frozen.json) and [feedback](feedback.json) separate the first trial and subsequent challenges from fresh development starts.
- [Every constructed context](cases.csv), [paired details](pairs.json), [independent audit](audit.json), [later disposition](follow.json) and [report corrections](CORRECTIONS.md) preserve zero opportunities and failed cases.
- [Tests](focused-tests.log) passed 37 of 37.
  All six frozen blocks and five selected development traces repeated byte for byte.
  Independent checks covered 1,176 impulse clocks, 98 directed arm records and 294 response windows.
  The nine masked and three genuine eligible controls matched exactly, as did all twelve line-disabled clean runs.
- [Reproduction guide](REPLAY.md), [local wrapper](replay.sh), [verified patches](final-checks.log) and [checksum list](manifest.sha256) cover the exact inputs and scope.
  Use [full.patch](full.patch) on fa0d8af or [after-input.patch](after-input.patch) on the exact supplied input.
  The full patch contains the unchanged validation input and the 15 research files.
  The research addition changes no gameplay file.

The local checkout is $EXPERIMENT_CHECKOUT.
HEAD is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
No changes were staged, committed or published.
The original checkout and shared installation were untouched.
The [ownership check](ownership.txt) and [cost log](cpu.jsonl) document local work.
I used only development IDs 9898300-9898367 and 9898400-9898459.
No locked reserve was simulated.
The freeze was at 12:47:30 UTC on 22 December 2026.
Metered work from 12:19 through 13:01 UTC charged 78.884 s, with a separate one-second cap for final hashing.
The longest batch took less than five seconds inside the shared slot.
This is a local research result with scoped tests.
No full match, release suite or integration was attempted.
