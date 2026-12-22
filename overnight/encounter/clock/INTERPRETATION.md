# What the measurements mean

## Are both runners making an honest attempt?

The shared motor accepts at most one requested swing in a two-second run.
Even a refused actual command uses that latch.
The fixed clock sends its command at 0.20 s without asking the gate first.
A held clock instead calls the same admission function used by the original motor with the current gait alone, once per 50 ms decision.
An unsuccessful inquiry leaves the latch open.
A successful inquiry sends the ordinary command and the actual motor still has to launch.
The on-time and shifted hold windows end at the same 0.65 s deadline.
A window that never opens counts as a decline, distinct from a refused actual command.
This distinction matters for counting action cost.

The private decision receives current self and a delivered position with age when available.
It needs a second usable position before estimating arrival.
The additional clocks only count invocations and use the runner's own gait or a single independent schedule choice.
The camera still runs, including blind and delayed conditions.
The same controller, camera and mechanics operate on the opponent in every contested trial.
B is free to react to the actual shared ball.

## Which actor touched first?

Read the measurements in this order.

1. Projected first arrival is the independently posed body or shoe on the original freely integrated incoming ball.
   It is a diagnostic when an incompatible earlier marker response has already diverted the recorded ball.
   A change in this prediction cannot select a new physical winner.
2. The original marker first counts only complete original paths.
   It includes incidental contacts.
   A supported useful action additionally needs the correct active toe, original timing window, forward transfer, support, no immediate repeated hit and positive recovery.
3. The pressure endpoint adds a separately reachable B, the same B activation, no later rival contact and positive rival clearance.
   The stronger deliberate threat additionally requires a credited B-only action.
   Comparing the same runner alone prevents an unopposed miss from becoming evidence of a defender's effect.
4. The compatible score requires agreement on first player, side and 2 mm proximity for both pressure and B alone.
   A stricter score also screens the residual fraction and outgoing path through the original horizon and does not waive an occupied start.
   The stricter path can be inconclusive even if the original marker outcome was positive.
   A clear trajectory with no touch does not count as a useful action.

The earlier of the recorded stop, first full or subdivided marker fault, limb risk, incompatible mesh bracket and outgoing uncertainty ends the admissible interval.
A response after this point cannot become an intervention or a second chance.
Censored attempts receive no success credit, but remain in the denominator.
Counts of unresolved trajectories overlap other failure diagnostics.
A zero against zero dominated by censoring is insufficient evidence of equivalence.

## How to read the evidence

- [Contrasts](report/contrasts.csv) list the event, denominator, both counts, gains, losses, both positive, neither positive, net percentage points and an exploratory exact paired sign calculation.
  The common subsets use post-activation information and are explanatory only.
- [Pairs](report/pairs.csv) have one line per draw, condition and command.
  Right and left summaries give decision state, decision tick, first sight in seconds and closed gate inquiries.
  No independent observations are gained by mirroring or trying another clock.
- [Cutoffs](report/cutoffs.csv.gz) give the first invalid time in seconds, 120 Hz step, fractional part, original witnesses, skinned bracket, signed surface discrepancy in millimetres and the count of earlier actual impulses.
  Rows are included for clean paths too.
  The original absolute step equals the zero-based step plus the recorded fraction.
- [Totals](report/totals.json) retain original and stricter results, individual-side counts, status distributions, actual support drift, exits and repeated contacts.
  [Physical starts](report/starts.csv) list the independent right-hand configuration digests.
  The first two groups contribute to the 96-draw primary comparison.
  Response and responseWide are the 24 separate starts.
  Their six changes reuse the same initial draws.
- [All paired differences](differences.csv) and [changed cues](changed.csv) include losses.
  [Concrete witnesses](witnesses.json) record decisions and outcomes from the lowest-numbered qualifying draw in each diagnostic.
  These examples illustrate comparisons without selecting the controller.
  The [raw batches](fresh) are the authoritative source for all of them.
