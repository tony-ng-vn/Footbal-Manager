# C3.2D. What changed the interception risk?

## Protocol before replay

Use the C3.2C set of 43 requests, including all 22 first departures triggered
by a risk check. Keep natural choices and requested alternatives distinct.
Verify the C3.2B traces and C3.2C rankings. Record the private race inputs
at the initial request and the actual rechecks through the switch. Keep
world data outside the decision function. Do not change the production game.

1. Reproduce the 14 crossings from updated opponent observations alone.
   Keep the initial launch, receiver and absolute release time fixed. Identify
   the rival driving the score. Compare sightings to actual positions and
   velocities before divergence. Separate updated motion from age, newly
   observed players and the effect of extrapolating to release. Applying
   the same race estimator to actual player states is a diagnostic, not
   ground truth about interceptions.
2. Reconstruct the check on the command actually under consideration. Keep
   unknown forecasts separate. Check whether the stored reference risk
   matches the last recheck. Inspect sensitivity around 0.5 without tuning it.
3. Suppress only the particular crossing that triggered the first departure.
   Preserve all earlier choices, the shifted-lead update, offside, expiry,
   later checks and physical execution. Verify the prefix including other
   players' commands. Compare the next ranking, actual strike and delivery,
   team play before opposition and opponent involvement by four and six
   seconds from the original carry request. Keep all 22 pairs, including
   repeated starts, no change and adverse cases. No choice from hindsight.

## Replay results

The ordinary decisions, events and rankings matched all 43 saved requests.
The 22 alerts came from 13 carry starts. Four requests won the qualifying
ranking. The other 18 were alternatives, including ten forward options.
These are selected switches on the frozen experimental motor. We did not
sample all checks, successful passes or live matches.

### Did a defender actually move into danger?

Updating opponent sightings alone put 14 original flights above the screen.
These came from eight starts. In all 14 there was exactly one opponent at
or above 0.5 on that updated flight. All were already in memory, and all
had a current sighting at the alert. Seven had a current sighting at the
initial request too. The other seven started with an older sighting.

Using the simulation's positions and velocities for all opponents, with
zero observation age, the same estimator flagged all 14 at the alert.
Seven were already flagged at the start and seven crossed later. Of the
seven already flagged, five started with an older sighting of the leading
opponent. The two splits are different. This comparison cannot validate
the estimator itself or tell us whether the defender would win the ball.

For example, in opening 45, away-11 chose away-6 at tick 652. At 653 the
private score on the fixed flight rose from 0.39 to 0.66. Home-7 had moved
less than a centimetre in that tick. The passer replaced a 0.25 s old
sighting. Using world states the score was 0.66 at both times. In opening
44, home-2 requested home-6 at 1549. Both sightings of away-8 were current.
The private score went from 0.39 to 0.52 and the world-based score from
0.44 to 0.57. A fresh reading can also reveal a changing race.

Holding one input of the leading opponent at its earlier estimate while
keeping the other inputs current gave the following sensitivities.

| Substitution on the fixed flight | Below 0.5 out of 14 |
| --- | ---: |
| Previous velocity | 11 |
| Previous position projected to the alert | 9 |
| Previous age plus elapsed time | 8 |

The swaps overlap. Age affects both projection time and risk weighting.
The age swap keeps the opponent in the calculation even beyond the normal
memory limit. These artificial combinations measure sensitivity, including
to actual changes of speed. They cannot identify 11 velocity errors.

### What did skipping the alert buy?

On the actual command, 21 of 22 revised risks reproduced exactly with the
known flight calculation. One hit the forecast horizon and used the fallback.
Seven alert scores were in [0.50, 0.55). In eight cases the stored risk
differed from the preceding sample. All 22 preceding samples were below
0.5, so using that sample would still have detected the crossing.

After skipping just the alert, 17 chose a different action or recipient
again before the next strike or another player's contact by six seconds.
Eleven did so on the very next tick (50 ms). All 11 came from the 13 cases
without a shifted receiver. None came from the nine with a shifted receiver.
When the receiver shifts, the controller stores the revised kick, including
its higher risk. That changes the reference for later crossings. Otherwise
it can test the old low-risk command again. This intervention changes one
branch decision and can affect many ticks. It does not impose a delay.

| Outcome across the same 22 requests | Ordinary 4 s | Skip 4 s | Ordinary 6 s | Skip 6 s |
| --- | ---: | ---: | ---: | ---: |
| Clean delivery to requested teammate | 0 | 4 | 0 | 5 |
| Teammate played before opposition | 11 | 13 | 15 | 15 |
| Opponent played before a teammate | 4 | 3 | 5 | 6 |
| Opponent played after a teammate | 0 | 1 | 2 | 7 |
| Neither played | 7 | 6 | 2 | 1 |

Time starts at the original carry request. Play means control or strike.
Clean delivery also excludes intervening deflections by others. All five
clean deliveries used an aim selected on a later tick. Four involved
a shifted receiver.
Two came from the four naturally selected requests. Only one came from
the ten unused forward alternatives. On that forward subset, teammate-first
play fell from six to four by six seconds.

At six seconds, three pairs gained teammate-first play and three lost it.
Opponent play anywhere in the window rose from seven to 13, with eight
gains and two losses. Five of the six net additional cases came after a
teammate had played. Calling these six extra interceptions would be wrong.
In opening 45 the clean pass to away-6 replaced a delivery to away-10.
In opening 46, away-9's natural request to away-6 at 2836 went from a
teammate playing first to an opponent playing first when the alert was skipped.

Keep the alert in place. Before changing estimation or commitment, measure
all eligible checks in current matches, including routes that stayed safe
and alerts that kept the receiver. Examine velocity changes against later
observed motion and separate stale sightings from continuous tracking.
Test the effect of storing a revised risk separately from changing the aim.
Include first team play, later pressure and field progress. These data alone
cannot rank policies or establish why a player circles the ball.

## Reproduction

First generate the inputs from [C3.2C](switches.md). Its saved switches
directory is the final argument here. Use a new output directory.

    python3 tools/compute.py --lane batch -- node research/experiments/decisions/switches.mjs artifacts/decisions-c2 artifacts/decisions-timing artifacts/risk-replay artifacts/switches
    node research/experiments/decisions/risk.mjs artifacts/decisions-c2 artifacts/decisions-timing artifacts/risk-replay > artifacts/risk.json
    node --test research/experiments/decisions/*.test.mjs

Each row contains the original and updated fixed flights (before, after),
their world-state comparisons (truthBefore, truthAfter), individual rivals,
input swaps, the actual rechecks and paired outcomes. For each time window
count non-null teammate and opponent records. Both present means the
opponent played later. Missing ticksUntilSwitch means no qualifying switch
before the boundary. Keep the opening, carry ID, request tick and target
together when joining rows.
