# Football management game

Our first product is a living 11v11 match with independent players, physical interactions and a cinematic 3D view.
Can a spectator explain a surprise from what the players could see and do?
Then take over as head coach and see whether a tactical change makes a visible difference.

## What we agreed

- Football comes first.
  Give players and staff goals, imperfect information, personalities and judgment.
  Expose personality gradually through behavior and staff observations.
  Model off-field life when it affects football decisions.
- Combine individual judgment with coach-defined freedom.
  Use coaching templates first.
  Investigate Guardiola's City 2022/23, Klopp's Liverpool 2019/20 and Simeone's Atletico 2013/14.
  Their records are evidence to investigate, never target outcomes.
- Let anticipation, positioning, technique and collective cover compete with pace.
  A missed signal, fatigue or past experience can influence a decision.
  Avoid scripted mistakes and predetermined scores.
- Keep a seeded deterministic simulation independent of graphics and UI.
  Include early inspection, live tuning and reproducible command history.
- Watch actual play in stylized 3D with a wide tactical camera, minimal HUD and optional pass and heat maps.
  Give one-click access to core screens, distinct possession shapes, tactical tradeoffs and a short evidence-based brief.

## Decisions to take together, one per conversation step

1. **Role settled for now** - Spectator in M1, head coach in M2.
   Wider club and career responsibilities can wait.
2. **Weekly loop** - What do I do between matches?
   How quickly can I advance?
3. **World and stakes** - Which clubs and competitions exist, and how is success judged?
4. **Squad building** - How much control do I have over recruitment, money and staff?
5. **People over time** - What carries forward, what can I learn, and how can I intervene?
6. **Matchday** - What can I see, change and delegate before, during and after play?

## Proposed releases

| Milestone | Done when | Status |
|---|---|---|
| M0 - Shared direction | Decisions, research, acceptance criteria and independently assignable tasks are in the repo | Design handoff |
| M1a - Motion preview | Wide and small scripted layouts share seeded playback and inspection. | Delivered |
| M1b - One possession | An unscripted 2v1 uses independent ball motion, physical contacts and replayable decisions across [three observed outcomes](../README.md). | Experimental |
| M1c - Watch 3v3 | Six players continue through changes of possession, shots, goals and restarts for one minute in [Match Lab](match-lab.md) and [headless replay](../research/small-match/confirmation/README.md). | Prototype with open close-contact issues |
| M1 - Watch one match | Two AI coaches and 22 players complete an autonomous 3D match with [observer review](observer.md), exact headless replay, inspectable decisions and replayable tuning changes. | Primary product goal |
| M2 - Manage one match | Choose a side, preview a change, adjust both shapes, inspect maps, read the brief and rematch in the [playtest](playtest.md). | Planned after M1 |
| M3 - Run a season | Choose a club, advance weeks, delegate, save and resume, reach final standings and measure season time. | Scope open |
| M4 - Build a career | Decisions about staff, players and resources have observable consequences across seasons. | Scope open |

## M1 integration and review

1. **Verify one continuous match.**
   Use the [autonomous 11v11 route](match-lab.md#watch-the-autonomous-match) on the integration branch.
   Check 22 independent players, one ball, both coaches, a change of ends, restarts and full time.
   Compare ordered events and final state at more than one viewing speed.
   Preserve the 3v3 defaults and the controlled labs.
2. **Explain the football.**
   Follow a press, a recovery and a surprise from sight and memory through intent to physical contact.
   Check a missed chance as carefully as a goal.
   Exchange roles or plans, alter one instruction and remove one sighting with the same opening.
   Evaluate whether the players' choices remain credible under those changes.
3. **Check presentation and performance.**
   Review the same passages at normal speed and in slow motion, including a strike, a miss, a contested ball and a rebound.
   Report contact distance, plant drift, loading failures, peak memory, startup cost and frame times separately from simulation throughput.
4. **Accept or narrow the release.**
   Use the [observer review](observer.md) and disclose incomplete laws, experimental controls and unverified hardware.
   A team, manager or player name must never select a gameplay exception.
   Keep the evidence for M2 independent of any desired result.

Keep 1v1, 2v1 and 3v3 as controlled development, training and evaluation environments.
A scripted 11v11 layout and a 22-model rendering test cover presentation only.
Promote a research result after a held-out comparison and a match transfer check.
M1 and M2 together deliver the original vertical slice.
A persistent human memory model, specific AI technology, custom tactical editor, league size and career economics remain open.

[Agent handoffs](HANDOFF.md) and [pressing evidence](research/pressing.md)
