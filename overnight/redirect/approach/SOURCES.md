# Sources checked before intervention

[Controlling speed and direction during interception](https://pubmed.ncbi.nlm.nih.gov/19949779/) motivates assessing the running speed a proposed intercept would require relative to current motion and physical limits.
It does not identify how a football boot should contact a pass.
[B-Human's intercept generator](https://docs.b-human.de/coderelease2026/motion/motion-walkgenerators/) and [rolling-ball challenge](https://docs.b-human.de/coderelease2025/challenges/kickin-rollin-challenge/) show the practical competition between turn, sideways travel and step timing.
This prompted tests with the same requested lateral movement and a different orientation.
No robot dynamics or stance parameters were imported.
[Contingency model predictive control](https://arxiv.org/abs/2102.12045) couples a nominal and an alternative trajectory at the first command.
Try one shared approach step before continuing the pass or falling back to a receipt.
Here a private estimate can be wrong and the opponent can move.
There is no trajectory guarantee.

[The prior decision](../RESULTS.md) separates a request, a moving strike and a teammate's next action.
[The independent tally](../../receipts/relay-check.json) found nine strict deliveries and eight with team continuation.
Only seven earned the intended recipient's own next action.
[Mixed sightings](../../receipts/mixed-notes.md) show why a newly sampled ball velocity need not be reliable.
Use no strike time or observed future movement in a choice.
[The movement comparison](../../validation/causal-cover/HANDOFF.md) found a quicker entry that lost a contact and a regain.
Preserve every dropped reception and measure the original request and the body response separately.
[The waiting experiment](../../runline/HANDOFF.md), the locomotion feedback and the repository's research/contact/receiving.md motivate keeping the normal along-lane approach, turn constraints and the live first-foot race.
No old timing or two-foot lab is required.
