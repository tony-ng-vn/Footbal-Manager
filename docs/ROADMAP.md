# Football management game

First watch a match between two autonomous teams. Can we understand the football and explain a surprise without intervening? Then take over as head coach and see whether a tactical change makes a visible difference.

## What we agreed

- Football comes first. Give players and staff goals, imperfect information, personalities and judgment. Expose personality gradually through behavior and staff observations. Model off-field life when it affects football decisions.
- Combine individual judgment with coach-defined freedom. Use coaching templates first. Investigate Guardiola’s City 2022/23, Klopp’s Liverpool 2019/20 and Simeone’s Atlético 2013/14. Their records are evidence to investigate, never target outcomes.
- Let anticipation, positioning, technique and collective cover compete with pace. A missed signal, fatigue or past experience can influence a decision. Avoid scripted mistakes and predetermined scores.
- Keep a seeded deterministic simulation independent of graphics and UI. Include early inspection, live tuning and reproducible command history.
- Watch actual play in stylized 3D with a wide tactical camera, minimal HUD and optional pass and heat maps. Give one-click access to core screens, distinct possession shapes, tactical tradeoffs and a short evidence-based brief.

## Decisions to take together, one per conversation step

1. **Role settled for now** — Spectator in M1, head coach in M2. Wider club and career responsibilities can wait.
2. **Weekly loop** — What do I do between matches? How quickly can I advance?
3. **World and stakes** — Which clubs and competitions exist, and how is success judged?
4. **Squad building** — How much control do I have over recruitment, money and staff?
5. **People over time** — What carries forward, what can I learn, and how can I intervene?
6. **Matchday** — What can I see, change and delegate before, during and after play?

## Proposed releases

| Milestone | Done when | Status |
|---|---|---|
| M0 · Shared direction | Decisions, research, acceptance criteria and independently assignable tasks are in the repo | Design handoff |
| M1a · Motion preview | Wide and small layouts share seeded playback and inspection. Scripted test motions only. | Delivered |
| M1b · One possession | An unscripted 2v1 uses independent ball motion, physical contacts and replayable player decisions. See the [three observed outcomes](../README.md). | Experimental |
| M1c · Watch 3v3 | Six players continue through changes of possession, shots, goals and restarts for one minute. [Watch in Match Lab](match-lab.md) or [check a replay without graphics](../research/small-match/confirmation/README.md). | Working prototype. Improve control in close challenges. |
| M1 · Watch one match | Two AI coaches and 22 players complete a match in 3D without user input. Pass the [observer review](observer.md). A headless replay reproduces the events with identical inputs. A developer can inspect a decision and replay tuning changes. | Longer-term target |
| M2 · Manage one match | Choose a side, preview a change, adjust both shapes, inspect maps, read the brief and rematch. Pass the [playtest](playtest.md). | First playable target |
| M3 · Run a season | Choose a club, advance weeks, delegate, save and resume, reach final standings and measure season time. | Scope open |
| M4 · Build a career | Decisions about staff, players and resources have observable consequences across seasons. | Scope open |

Use small controlled situations to explain problems seen in 3v3 before scaling up. M1 and M2 together deliver the original vertical slice. A persistent human memory model, specific AI technology, custom tactical editor, league size and career economics remain open.

[Agent handoffs](HANDOFF.md) · [Pressing evidence](research/pressing.md)
