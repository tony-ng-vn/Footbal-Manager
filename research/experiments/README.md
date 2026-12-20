# Football experiments

## Timing pilot

Can a small pass timing model rescue more receptions than it costs on new starts, including unfamiliar defender reactions?
This is a bounded replication of [Experiment 002](../intelligence/stopping/protocol.md) with fewer practice openings.
It tests whether the original timing choices are useful on a small CPU budget.
It cannot identify why a player waited or establish the best controller for a match.

The [pilot](pilot.json) compares three policies with the same seed, hidden width, batch size, learning rate and epoch budget.
The direct model commits to one of 11 timings from the opening observation.
The snapshot model reuses that observation with a clock.
The repeated model can also see current motion every 100 ms.
The direct model has more output weights and different targets, so comparing these three does not isolate the value of another look.

1. Practice on 1,200 openings from 101000.
2. On 400 selection openings from 110000, choose each trained checkpoint by most receptions, then lowest loss and earliest epoch.
   Choose the configuration by receptions, then fewer losses against immediate play and finally declared order.
   Choose the best fixed delay on this same set, preferring the earliest tie.
3. Freeze the weights and fixed delay before checking 400 independent validation starts from 270000.
   Do not change the selection after this check.
4. Compare with starting immediately, always delaying 100 ms, the chosen fixed delay and the published five-response forecast.
   The forecast had 4,000 training openings and multiple opponent responses.
   It is a stronger reference with a different training budget.
5. Score 300000 through 301199 on the original mixture and 301200 through 301999 against unfamiliar 100, 300, 500 or 700 ms commitments.
   Every policy faces the same actual response, independent ball and six-second deadline.
   Count all starts, rescues, losses, clean receptions, delays and expiries.
   Require positive paired gains over immediate play in both groups with approximate 95% intervals above zero before claiming transfer.
   An absent interval cannot establish a gain.
   No result automatically changes gameplay.
