# Keep the first usable sighting

The original player can react to a changed trajectory without knowing who touched the ball.
Neither waiting for a second sighting nor extrapolating half a sample met the frozen loss rule.
I left the game, waiting rule, rolling forecast, archived inputs and previous study unchanged.

[The complete patch](changes.patch) applies directly to fa0d8af952a83b95c6d4e3617247448be6d6aa90.
It includes the earlier study, so do not stack it on top of the previous patch.
[Twenty measured rounds](feedback.json), [the causal diagnosis](diagnosis.md), [fresh results and losses](validation.md) and [the full report](report.json) are the main records.

## Most useful evidence

- One [screened deflection](controls.json) occurred at 0.334073 s.
  Until the next visible ball point, changing the hidden future had no effect on the receiver.
  The first visible difference at 0.350 s moved the destination by 1.053 m.
  The first physical difference was at 0.35833 s and the action label changed at 0.400 s.
  A single late view at 0.450 s changed the destination by 4.103 m relative to continued blindness on the changed trajectory, versus 0.0053 m on the original line.
  With no view the player continued identically through 0.550 s.
  The [hidden-runner counterfactual](runner.json) also stayed identical through tick 8 despite different actual routes from tick 7.
  Only at reappearance on tick 9 did the target change by 4.513 m on the same ball.
- On [9878458](bounded.json), Home 8 struck at 0.354391 s.
  Home 9 had a fresh position at 0.400 s, 45.61 ms later.
  The original 7.763 m/s reading led to his touch at 0.71039 s and carry at 2.69639 s.
  Replacing just that velocity by the previous forecast for one decision gave Away 4 the touch at 0.72361 s and the next carry at 2.34597 s.
  The first target alone lost the meeting, and restoring just the target rescued it.
  Both branches saw the ordinary velocity again at 0.450 s.
  By 0.700 s a generous upper bound still left the foot 0.04194 m short before the opponent arrived.
  The initial error was in the estimate and choice.
  The eventual obstacle was physical reach.
  The full proof in [the diagnosis](diagnosis.md) includes the case where that bound was inconclusive.
- The [17 earlier clean forecast regressions](cluster.json) reduce to two physical occasions, 16 observers of one [verified rebound](rebound.json) and one player without a track of the passer.
  The 15,406 forecasts cover only four openings, 901 distinct times and 48 contact or restart segments.
  Even the 132 disjoint windows remain correlated.
  Ordinary confidence estimates treating readings as independent would be misleading.

## Challenge on fresh starts

The [initial protocol](file://$EXPERIMENT_CHECKOUT/research/phase1/perception/changes/PROTOCOL.md) preceded development.
PROTOCOL.md here is a byte-for-byte archive whose project-relative reference resolves in the source directory.
The [final selection](FROZEN.md) and [source hashes](frozen.sha256) were [frozen](freeze.txt) at 11:38:01 UTC before opening the new groups.
The [range check](ranges.txt) found the existing perception reservation and no conflicting study.
Development used 9878000-9878005, 9878300-9878363 and 9878400-9878527 plus known examples.
The 12 held-out 11v11 seeds 9878100-9878111 used the reference teams and a changed opponent, reversing ends every two starts.
The 64 controlled seeds 9878200-9878263 were repeated at two distances and two opponent speeds.
All these groups are now spent.

The named receiver, the passer, another teammate, an opponent, simultaneous touches and no contact are distinct.
A team next play requires an actual aimed, powered pass, shot or carry before a stoppage and within four seconds.
Control, a request and a physical touch are separate fields.
A missing play at four seconds can be censored by the window.
Direct transfers to a rival are reported separately.

| Within the same 11v11 delivery | Reference | Changed opponent |
| --- | --- | --- |
| Early-eligible releases | 23 | 24 |
| First vs second velocity error, median m/s | 4.021 vs 0.317 | 2.702 vs 0.155 |
| Named first, original / first omitted / extrapolated | 16 / 17 / 16 | 11 / 9 / 11 |
| Team next, same order | 19 / 17 / 19 | 13 / 14 / 14 |
| Team next gained / lost by hiding the first | 1 / 3 | 1 / 0 |
| Team next gained / lost by extrapolating once | 2 / 2 | 1 / 0 |
| Early and late both possible | 22 | 21 |
| Team next, original / early omitted / late omitted on that subset | 18 / 16 / 19 | 13 / 14 / 13 |

The [two altered direct losses](explain.json) involve Away 10 on 9878101 and 9878111 at tick 66.
Their launch times and velocities differ slightly on opposite ends.
Treat them as a repeated pattern.
Both stock touches preceded the planned late omission by about 12 ms.
Both disappeared from the matched-late comparison.
Removing the first sighting put Home 8 first in each.
Home 8 also played next in the originals, so there were no lost team next plays in those two cases.
In a post-panel explanation each substituted destination alone, facing alone and both together also lost both touches with the original measurement still available.
Holding only the first velocity lost the first ball to Home 8 but let Away 10 recover the second and pass much later at 5.492630 s.
The supplemental explanation did not change the frozen estimates, panel, rule or score.

On the controlled ordinary-length starts, waiting lost two original first contacts with no gains under each opponent condition.
On 9878216 with the initially still opponent it removed a touch at 0.776934 s and a carry at 3.883333 s within the scored window.
No fresh controlled first-mask or delay loss went directly to an opponent in that window.
The direct turnover at 9878458 is a development example.
The faster estimate gained eight and lost four team plays in the 64 ordinary still starts.
On the shorter closing group it gained three and lost five despite increasing named first contacts from 18 to 19.
The [validation tables](validation.md) include the common-time body differences, retained-play movement, target and facing controls, lengths, exclusions and losses.

On stock games the unscheduled reader proposed zero edits in 64,680 and 64,206 steady private observation triples.
Those opportunities occurred at 3,802 and 3,736 match ticks.
Proposals outside this definition include 268 and 409 one interval after a contact.
A silent second reading can still follow a poor extrapolation.
On the second real gap pass, the unmodified one-step miss was 0.015 m versus 0.263 m after extrapolation.
When actively applied to everyone, the reader changed the reference game's total named deliveries from 42 to 35 and the changed opponent's from 45 to 55.
These games had already diverged by the sampled frame after the first edited command.
Do not equate their totals with same-pass rescues.

## Original deliveries and latency

[Baseline](baseline.json), [first omission](first.json), [late omission](late.json), [one-command movement controls](channels.json) and [screen geometry](screen.json) keep the original clocks.

- On 83167, Home 2 struck at 43.621220 s in tick 872.
  Home 7's first request at tick 873 was a race 8.023 m back along the observed line.
  The wait began at 874.
  He retreated 3.505 m before receiving, versus 3.400 m without the first point, 3.507 m without the later one and 3.393 m with only the first masked destination.
  None created a next deliberate play within four seconds.
- On 9886000 the pass came at 15.499299 s, about 0.70 ms before tick 310.
  Away 8 initially measured 0.09245 m/s and kept supporting.
  He advanced 5.512 m along the delivery, touched at 17.962857 s and passed at 19.031993 s.
  Hiding the later point instead changed the next play to a carry.
- On 2201, Away 9 originally touched at 8.520132 s.
  Hiding his first post-release image or changing target and facing together gave the first contact to teammate Away 8.
  Neither single movement substitution did so.
  In the original, Home 10 screened the ball inside Away 9's gaze cone from ticks 205 to 227.
  His estimate at 213 was 450 ms old but only 0.02949 m off.
  Removing the last available image at 204 preserved the rival's strike at 10.691667 s, next touch at 10.700 s and control at 10.900 s.
  Home 10's choice was dated 211, power was requested at 212 and actual contact came in 213 substep 5.
  Away 9 next saw the ball at 228.
  That one additional missed sighting does not explain this loss.
- On 83167, Away 8 had fresh ball readings during all eight 2.7 m/s carry requests on ticks 214-221.
  Control was recorded at 11.0333 s but there was no powered strike, only a passive touch at 11.100 s.
  This supplies an execution counterexample without assigning the separate roll issue to perception.

[Lopez-Moliner and colleagues](https://personal.fgb.vu.nl/~jsmeets/2010/Catching-EBR10.pdf) motivated equal-duration visual interruptions at different times.
[Link and Hoernig](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0179953) motivated keeping control and an actual subsequent action separate.
The archived [measurement study](../../receipts/mixed-notes.md) motivated the mixed first interval and the immediate-impact velocity reference.
These tests use the simulator's 20 Hz decision and 120 Hz motor clocks.
They make no claim about human reaction thresholds.

## Reproduction and integrity

The checkout is $EXPERIMENT_CHECKOUT on t3/phase-1-vision-scanning-and-memory.
The head is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The read-only coordination reference remained 38e33b92d94c68ce96c3c90715a6892daf056bcf with no open perception instruction.
New source is confined to research/phase1/perception/changes.
The [README](file://$EXPERIMENT_CHECKOUT/research/phase1/perception/changes/README.md) lists all commands, including the optional archived checks.
Node 26.15.0 was used.
Use a new output directory if replaying these now-used cases.

- Primary commands were `node --single-threaded research/phase1/perception/changes/paired.mjs fresh base 0`, the corresponding fixture command and each side and offset, then the pressure panels and report.
  The [command ledger](cpu.jsonl) records the exact payload arguments.
  The [wrapper](job) goes through agent-process, the shared low-priority slot and the [meter](meter.py).
- [Ten experiment tests](tests-green.log) and [six earlier reader tests](prior-tests.log) passed.
  The [final native check](parity-final.log) matched every frame and private decision digest for 1,663 frames and 36,586 observations with neutral hooks and with true input velocity perturbed.
  All 47 independently matched original release outcomes agreed with the continuous stock observer.
- The initial archive checks exposed import order, impact versus end-of-step velocity and four-decimal archive rounding differences.
  The corrected replay compares the matching clocks and precision.
  A failing [gap assertion](tests.log) exposed the difference between a raw residual and a delivered forecast.
  The [paired audit](audit.log) found zero previously counted next strikes coincident with a whistle.
  Use [late-corrected.log](late-corrected.log) for request subtypes because the earlier display in r2.log showed the first stock label against the late branch.
  Underlying events and scores did not change.
- The [patch verification](verification.log) checked the base using a temporary index and compared all 42 source files byte for byte in a temporary source export.
  The export reproduced the two witness cases, hidden-runner and deflection controls and all aggregate results byte for byte from the saved panel data.
  It did not rerun the entire panel.
  The [manifest](study.sha256) covers study evidence, including the 188,512-byte patch with SHA-256 3b44621a84613cd434969e43e6bb460f663e0953cda429732beebfb81bdc90ac.
  The [handoff check](handoff-check.log) verifies the manifest and local links.
  Previously archived source, patch, handoff and evidence hashes were rechecked.
- The work began at 11:03:17 UTC on 2026-12-22 and patch verification finished at 11:48:42 UTC.
  Including the final 49-file integrity and link check at 11:51:27 UTC, 64 metered payloads consumed 103.836 CPU seconds and were conservatively charged 108.181 seconds.
  The longest payload ran 9.74 seconds and the outer process limit was 38 seconds including slot waits.
  One outer timeout produced no result or meter row and its exact CPU time is unknown.
  I kept six seconds of reserve against the 115-second allowance and then logged admission times and declined one late start before running the successful unchanged batch.
  No memory or load override, parallelism, rendering, installs, publication, branch switch, main checkout changes, commits or pushes were used.

## Next decision

Keep the measured position and mixed velocity available to the player.
If pursued, test whether the intended meeting is still physically achievable when the next private point arrives, using the same body and ordinary ball path.
Use fresh starts, retain both named-to-rival and team-play losses and require the identical-history controls to stay exact.
The trials cover opening passages and a three-player challenge with a requested launch.
They do not establish a season effect or a deployable new reader.
