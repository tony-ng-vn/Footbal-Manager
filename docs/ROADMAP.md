# Football management game

The first playable release should answer one question. After watching a full match, can I explain what my team tried, change something and see the difference?

## What we agreed

- Football comes first. Give players and staff goals, imperfect information, personalities and judgment. Expose personality gradually through behavior and staff observations. Model off-field life when it affects football decisions.
- Combine individual judgment with coach-defined freedom. Use coaching templates first. Investigate Guardiola’s City 2022/23, Klopp’s Liverpool 2019/20 and Simeone’s Atlético 2013/14. Their records are evidence to investigate, never target outcomes.
- Let anticipation, positioning, technique and collective cover compete with pace. A missed signal, fatigue or past experience can influence a decision. Avoid scripted mistakes and predetermined scores.
- Keep a seeded deterministic simulation independent of graphics and UI. Include early inspection, live tuning and reproducible command history.
- Watch actual play in stylized 3D with a wide tactical camera, minimal HUD and optional pass and heat maps. Give one-click access to core screens, distinct possession shapes, tactical tradeoffs and a short evidence-based brief.

## Decisions to take together, one per conversation step

1. **Manager role** — What do I own, and what can staff handle?
2. **Weekly loop** — What do I do between matches? How quickly can I advance?
3. **World and stakes** — Which clubs and competitions exist, and how is success judged?
4. **Squad building** — How much control do I have over recruitment, money and staff?
5. **People over time** — What carries forward, what can I learn, and how can I intervene?
6. **Matchday** — What can I see, change and delegate before, during and after play?

## Proposed releases

| Milestone | Done when | Status |
|---|---|---|
| M0 · Shared direction | Decisions, research, acceptance criteria and independently assignable tasks are in the repo | Design handoff |
| M1 · Watch one match | Two teams play to full time in 3D. A headless replay reproduces the events with identical inputs. A developer can inspect a decision and replay tuning changes. | Proposed technical preview |
| M2 · Manage one match | Choose a side, preview a change, adjust both shapes, inspect maps, read the brief and rematch. Pass the [playtest](playtest.md). | First playable target |
| M3 · Run a season | Choose a club, advance weeks, delegate, save and resume, reach final standings and measure season time. | Scope open |
| M4 · Build a career | Decisions about staff, players and resources have observable consequences across seasons. | Scope open |

M1 and M2 together deliver the original vertical slice. A persistent human memory model, specific AI technology, custom tactical editor, league size and career economics remain open.

[Agent handoffs](HANDOFF.md) · [Pressing evidence](research/pressing.md)
