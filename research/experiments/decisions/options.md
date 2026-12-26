# C3.2A. Which options does the player see next?

Use the frozen C2 controls and private rankings. No new interventions, scoring
changes or training. Match all 48 primary pairs to the saved traces. The eight
lower-ranked challenges stay outside the comparison. Keep later beliefs in
local evaluation logs only. Do not feed them back into the starting choice.

## Before looking at results

Use four seconds from the request, with a separate six-second follow-up.
Stop at the first opposing control or strike, or a stoppage. Retain missing
opportunities, ambiguous plays and branches where nobody makes another choice.
Use C3.1's initial consecutive carry strikes and last team position for the
18 repeated carries and the 12 with no upfield gain. Freeze those groups at
four seconds even when following up at six.

1. After the original player's first strike, take their first full reranking
   before a teammate plays. Do not count a second impulse as a new decision.
   Separately track the first teammate to control or strike, even if different
   from the intended recipient. Inspect that player's first full ranking after
   their first contact in the sequence and up to their first strike or another
   player's play. Flag one-touch strikes with no intervening ranking. For a
   receiver compare to their own view, not the passer's menu.
2. At each ranking record the private teammate sightings, pressure estimate,
   position, facing, velocity, boot state and live commitment. Keep each offered
   pass, release forecast, predicted meeting point, time, route risk and rank.
   Record rejected forecasts separately. A visible teammate need not be offered.
3. Track outlet identities, not just counts. Use known release plus a projected
   meeting and route risk below the controller's existing 0.5 screen as one
   diagnostic. Also show known routes without this screen. Risk is a heuristic,
   not a calibrated probability. Unknown observation and forecast horizon are
   separate from infeasible release and an out-of-play route. An improvement
   after missing velocity can reflect better information alone. Compare cases
   with fresh motion at both decisions separately.
4. Track the actual next choice and the fate of previously offered receivers.
   Compare both branches from the same start when possible. A new option or
   a different choice does not prove the touch caused it or a pass would work.
   Testing unused alternatives belongs to C3.2B.

## Reproduction

Use the [C2 paired run](README.md) and a new local capture directory. From
the repository root run the following, using the shared compute queue for
capture. Keep individual views and reports under ignored artifacts.

    node research/experiments/decisions/capture.mjs artifacts/decisions-c2 artifacts/next-views
    node research/experiments/decisions/options.mjs artifacts/decisions-c2 artifacts/next-views > artifacts/options.json
    node --test research/experiments/decisions/*.test.mjs

Capture matched all 96 six-second C2 traces and the starting menus. The report
groups by request. The initial winning action can differ from the request
on an alternative branch. Each view is a full ranking, so the time of a fresh
view only bounds when the player recovered their velocity estimate.

## What happened before the second kick?

Of 18 repeated carry branches, 17 selected another carry at some later ranking
and 16 did so at the first ranking after striking. Those totals miss the order
of events. In five branches the first two strikes shared the same aim timestamp
and both happened before the next full ranking. All five were in the 12 with
no upfield gain. In four of those five the aim had changed between the initial
request and the first strike. This shows reuse, without establishing whether
the second strike was intentional.

| Between strikes in the 12 without gain | Branches |
| --- | ---: |
| Same aim, no new ranking | 5 |
| Ranked again, no forward outlet cleared the screen | 5 |
| Ranked again, a forward outlet cleared the screen | 2 |

Of the seven that reconsidered, six initially chose carry. The two forward
cases are useful for a later replay. In opening 50, home-11 at 1876 chose
carry again at 1888 despite a route to home-10. The initial motion estimate
was missing. In opening 45, home-11 at 919 was an alternative carry request.
The player ranked a pass first at 936, then chose carry at 952 with a forward
route to home-8. Checking only the first ranking would miss this opportunity.

## What changed by the first new ranking?

These counts include rankings after a second kick. Added and lost outlets can
overlap. Forward means a projected meeting upfield of the observed ball.

| Four seconds from the request | All repeated carries | Without gain |
| --- | ---: | ---: |
| Branches with a new ranking | 18 | 12 |
| Newly sighted teammate | 8 | 8 |
| Newly offered pass | 7 | 5 |
| At least one known route | 13 | 9 |
| At least one route below the risk screen | 10 | 6 |
| At least one forward route below the screen | 4 | 2 |
| Gained a screened outlet | 6 | 3 |
| Lost a screened outlet | 7 | 5 |
| Fresh ball motion at both rankings | 12 | 8 |
| Gained an outlet with both readings fresh | 3 | 1 |
| Lost an outlet with both readings fresh | 6 | 4 |

In the 12 without gain, perceived pressure fell twice, rose twice and was zero
at both rankings eight times. Two of the three apparent gains started without
a motion reading. The one gain with fresh readings came after both strikes
(opening 51, home-9 at 2166). The player then chose a pass to home-2.

Only four of the 12 retained a screened pass to the same teammate, six routes
in total. Five had a shorter forecast preparation time at the new ranking.
None would release earlier after adding the elapsed time. The receiving point,
opponent positions and interception risk could also change. This comparison
alone cannot tell us whether taking the extra time was worthwhile.

## Who got to decide next?

At four seconds the actor ranked again in 29 carry and 12 pass branches.
Only 11 pairs had a new actor ranking in both branches. Comparing the two
groups as if they contained the same players in the same situations would
select for players who remained involved.

A teammate played before the opposition in 17 carry and 18 pass branches.
Two struck first-time. In 30 of the other 33, the first post-contact ranking
had a current ball position but no velocity estimate. All offered passes in
those 30 had unknown release forecasts. Players still chose 16 passes and 14
carries. Twelve of the 30 ranked again with fresh motion before their strike,
another player's play or the cutoff. Ten of those 12 then had a screened
outlet. At six seconds 38 of 41 first post-contact rankings lacked motion.

The receiver is the first teammate who actually played. We cannot assume they
were the intended target. These are selected pre-calibration examples. No
unused pass was tried here. The screen cannot establish that a route would
work, that carrying caused it to appear or that a player made a mistake.
