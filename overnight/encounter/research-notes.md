# Sources and limits

I read the supplied [source notes](../SOURCES.md), [feet report](../feet/follow-through/HANDOFF.md), [timing report](../timing/HANDOFF.md) and [strike audit](../receipts/strike-audit.md).
The exchange has a single SOURCES.md at the top level.
I used its links as design leads and did not independently browse or import outside code, assets or constants.

The [football 1v1 study](https://pubmed.ncbi.nlm.nih.gov/28688301/) and [pressing intensity paper](https://arxiv.org/abs/2501.04712) prompted turning a runner about the same physical starting position and testing approach versus retreat.
The [bipedal soccer demonstration](https://deepmind.google/research/publications/31284/) suggested testing a real change of the next action.
The [pitch control model](https://static.hudl.com/craft/downloads/SSAC2018_Beyond_Expected_Goals.pdf?mtime=20180327111214) is secondary context only.
The important measurement here comes from the local matched solo path, which distinguishes opportunity from a subsequent clearance.
The [Box2D notes](https://box2d.org/documentation/md_simulation.html) motivated testing the remainder of a time step.
They supplied no replacement solver.
The [B-Human walk kick](https://docs.b-human.de/coderelease2024/motion/motion-walkkickengine/) suggested treating admission and request separately, which the supplied motor already implements.
The repository's experiment history motivated counting gains and losses on paired starts, testing an earlier view and excluding ordered-phase learning claims.
The [recorded strike audit](../receipts/strike-audit-v1.json) motivated the separate first loss of credibility, the 2 mm diagnostic and a continuous chord check even below 2 mm.
