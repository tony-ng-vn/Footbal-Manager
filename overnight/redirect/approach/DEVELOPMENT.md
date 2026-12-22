# Why commitment cost a receipt

All examples and counts on this page are inspected development.
They cannot validate the chosen controller.
The original reports remain unchanged.
[The source review](SOURCES.md) and [starting plan](START.md) preceded the measured tests.

## The first harmful change

[The five matched passages](diagnose.json) reproduce the original release, change tick, decision prefix hash, contact time and incoming receipt result.
[The compact log](diagnose.txt) records the truncation tests.
Here are the two different ways a change hurt on 9880407, release tick 99.
The actor was away-6.

1. At tick 112, the prior option first changed the physical request.
   At step 672 its foot differed from ordinary by 20.01 mm, its root by 0.42 mm and its yaw by 0.04909 radians.
   The first physical swing difference came much later at step 738.
   With zero power throughout, the same physical approach still missed the incoming pass.
2. After two identical preparation decisions, giving the third at tick 114 and then withdrawing brought the touch forward by 0.110 s relative to withdrawing immediately.
   The next play changed from away-6 to opponent home-10.
   In [a one-request intervention](pivots.json), keeping only the changed action, aim, reason and declared time reproduced this loss with identical roots, feet and swing for that entire tick.
   Keeping only the turn and step did not.
   At tick 115 the two gazes differed by 40 degrees.
   The receive request still saw home-10, while the pass request saw away-5 and lost home-10 from current view.
   The next ordinary receiving destinations differed by 1.568 m, then root movement diverged at tick 116.
   This is a measured change in available information and decision.
   It does not isolate any one player sighting as its sole cause.
   [The attention check](attention.json) compares the actual private views.
3. In the full approach, withdraw after 15 requests and away-6 still meets the ball at 6.396275317 s.
   This is a residual strike under a receive request and earns no redirect credit.
   Give the 16th request at tick 127 and the combined step and heading move the boot by 22.55 mm on step 762.
   Home-10 next contacts the ball at 6.769257106 s.
   Either component on its own still saves the incoming touch.
   Power alone does not reproduce the miss.
   The two paths agree through the private observation at 127.
   This is a local counterfactual, not a universal threshold at 16 ticks.
   Other earlier withdrawal times win and lose nonmonotonically.

The live player chooses the next gaze from the emitted action.
An ordinary receive can request a shoulder check, whereas a pass turns attention back toward the torso.
The motion, attention and loaded leg therefore have to be inspected separately.
A changed label cannot by itself establish a pass.

## Other anchors

- On 9880404 at tick 265, home-8 began at 271 and abandoned after three unpowered requests.
  He never met the ball.
  Away-10 reached and carried in both branches.
- On 9880613 at tick 93, away-6 withdrew without power after three requests.
  The ordinary touch was at 6.094819 s and the changed one at 6.083930 s.
  He lost the next play to home-8 despite that earlier interception.
  Two preparation requests followed by withdrawal still let him carry.
- On 9880614 at tick 162, home-8 could select home-2 from a 0.35 s old private sighting.
  The positive pass reached home-2, who passed next.
  Removing the sideways target sent the first touch to away-3.
  Removing power left the first foot at home-8 and gave away-3 the next play.
- On 9880407 at tick 171, away-10 could play first time to away-5, who passed next.

## How the decision changed

See [the measured feedback](feedback.json) for commands, successive assumptions and failed challenges.
[The old controller failed a new test](red.tap) for the missed delivery.
A separate test requires real moving-ball play, which rules out constant refusal.

Keeping ordinary receiving orientation until loading preserved both old target actions and added the development gain.
Holding that orientation through contact as well kept all three gains but lost all three next plays without power.
Waiting to emit a pass until loading lost all three privately sighted outlets.
The players still saw the ball, yet the remembered outlets aged past 0.45 s during ordinary shoulder checks.
The aborted no-power route on 9880407 still lost the next play.
The ordinary gaze policy is not always advantageous.

The complete old validation block became a 77-feed development challenge under the new private assignment.
Each arm evaluated the same 40 reference and 37 lower-opponent open feeds.
An individual drop means an original successful named reception that disappears.
A new loss means a next opponent play or award absent in ordinary play.
The table does not allow regained receipts or avoided losses to conceal those individual costs.

| Approach | Changed | Powered | Dropped | New losses | Target acted | Uninterrupted own plays |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary | 0 | 0 | 0 | 0 | 0 | 38 |
| Prior pass | 33 | 20 | 5 | 4 | 2 | 33 |
| Ordinary facing before load | 33 | 20 | 4 | 4 | 2 | 34 |
| One return time | 26 | 15 | 3 | 3 | 2 | 32 |
| Also cap lateral speed by braking distance | 26 | 15 | 3 | 2 | 2 | 32 |
| Two return times without speed cap | 26 | 14 | 1 | 3 | 2 | 34 |

[Initial wider comparison](inspect-late.json), [one return time](inspect-blind.json), [braking](inspect-brake.json) and [two return times](inspect-extra.json) contain the paired results.
The early records predate additional audit fields for late contact and the selected declaration.
Do not count the early `wrongIntent` flag for a strike occurring after the three-second incoming window.
The frozen fresh scorer explicitly separates late re-kicks.
The command and timeline equality checks use the live game in every version.

The two-return approach had the fewest original drops among alternatives that kept the known gains.
It recovered a lower-plan receipt by cancelling three observations into the approach on 9880405 at release 432 and another by withdrawing one observation earlier on 9880407 at 429.
It still dropped 9880401 at release 300.
Two target actions under the reference opponent came from the same seed.
One of them replaced a lost prior gain on a different seed.
Both the prior and selected controllers failed the development safety rule.
Only the fixed diagnostic proceeded to the pilot, under [the predeclared limits](FREEZE.md).
