# Can a player keep the ball with one touch?

**Keep this change offline.** Taking speed out of the approach helped receivers on open passes. It also gave opponents time to win three extra races and produced long sequences of small impulses. A higher control count alone would have hidden both problems.

## What changed

[The trial](receiving.mjs) runs after a player's private decision to receive and before the existing motor. The baseline uses the unmodified request. The two independent adjustments use the player's current estimate of arrival time. Neither has access to actual ball velocity, future observations or the result.

- `brake` moves the target up to 0.5 m along the observed ball path. The aim is to approach no faster than the runner can brake in the remaining time. Use the motor's short approach horizon, 80% of its acceleration budget and one decision to react. Lateral aim is unchanged.
- `taper` reduces the requested turn only when the estimated arrival is within one observation interval (50 ms). When time runs out the requested heading is the current heading.
- `both` applies both adjustments to **every** active receiver, including the defender. Same motor, reach, ball and referee in every condition. No new collision rule.

The [drill](receipt.mjs) counts a delivery only when the first physical event among player contacts is the passer striking a pass and the designated teammate is next. For an already rolling ball the receiver must touch first. Leave 0.5 s after contact. **Settled** requires the engine's control diagnostic within that window before a new strike, a different player touch or a stoppage. In this build that means 0.2 s within 0.85 m of the root, low enough to play and under 1.6 m/s relative horizontal speed. **Clean** also requires no further touch before control. **Repeats** count all later passive impulses from that player in the half second up to a stoppage, including after control. Each impulse retains its event index.

## What transferred

One CPU worker. Seed 2 is a controlled continuation on a 105 × 68 m pitch. Counts below exclude the second, rotated direction. Extra players make short runs away from the lane. They can change what a player sees. The 22-player runs have at most three independent decisions per observation. See [two separate recordings](bursts.md) for autonomous 11v11 play.

**Development on [9465ec3](https://github.com/tony-ng-vn/Footbal-Manager/tree/9465ec3bd2f29f451a85e3a526777c774c20cdeb).** Two teammates decide, a distant opponent holds. In 31 setups only 22 deliveries had arrived by 2.6 s. All 31 reached the teammate by 3.3 s. The longer window separates slow deliveries from actual misses. Combining the changes raised settled controls from 6 to 31 and clean controls from 6 to 29. Median time to contact increased by 79 ms on paired receptions.

With 22 players and new observations there were 18 passes from the same 31 setups. Original, turn only, braking only and both gave 4, 4, 17 and 18 settled controls. Braking alone lost a control. In initial pass 9 at 1.609781 s the root moved into the normal at 1.216 m/s. Turning added 1.832 m/s. The combined change reduced the impact, but required eight more touches before control in that case. The release stayed identical.

**Unfamiliar tests.** We froze both adjustments before moving to [89e6259](https://github.com/tony-ng-vn/Footbal-Manager/tree/89e62591ea03d97264a3b21e5a689891955a1572). The new starts varied distance (9–20 m), lane, approach and pressure. Only one of 16 setups with an active opponent opened with a pass in the three-player group. Most players chose to carry. To test the race independently, we also started a ball rolling at 3.8, 5.5, 7.7 or 10.4 m/s. Each player still had a private view. First touches won fell from 32 to 29 of 36. Clean controls fell from 12 to 10. Repeats rose from 21 to 63.

**Recheck on [1020080](https://github.com/tony-ng-vn/Footbal-Manager/tree/1020080fb73fd020c7aa9bde13584ee8d4e9c241)** after the change to pressing distance. Compare the original request with `both`. Rotating the scenarios reproduced the counts.

| Setup | Starts | Receiver first or next in time | Settled | Clean | Repeats |
|---|---:|---:|---:|---:|---:|
| New passes, 3 players | 24 | 8 → 8 | 1 → 6 | 1 → 6 | 0 → 1 |
| New passes, 22 with new observations | 24 | 2 → 2 | 2 → 2 | 2 → 2 | 0 → 1 |
| Rolling, distant marker | 12 | 11 → 11 | 6 → 9 | 5 → 4 | 9 → 32 |
| Rolling, defender 4.5 m off line | 12 | 11 → 11 | 8 → 8 | 6 → 4 | 8 → 29 |
| Rolling, defender 2.2 m off line | 12 | 10 → 7 | 3 → 2 | 2 → 2 | 5 → 2 |

The ninth pass in the three-player group arrived after the 4 s cutoff in both arms (4.093 vs 4.153 s). The rolling counts matched with 3 and 22. Four controls gained and two lost, one clean control gained and four lost. Three starts had no contact in either arm. All three extra races lost (12, 13, 17) went to the defender. The remaining 29 paired touches had 17 smaller impulses and 12 unchanged. The worst first receipt was 4.606 N s in both. Physical signed gaps spanned −0.0133 to −0.0006 mm before and −0.0133 to −0.0051 mm after. Negative means overlap. No rig measurement enters the comparison.

### Inspect the exceptions

- **Challenge 1, three players.** Same 12.5 m outlet setup. The pass left at 0.434786 s. Receipt moved from 1.903636 to 1.980384 s. Impulse fell from 3.635 to 2.682 N s and outgoing horizontal speed from 2.648 to 0.538 m/s. Control appeared at 2.183333 s. The largest change in sweep velocity over consecutive steps around that receipt worsened from 1.886 to 2.471 m/s. The powered passer still had an 8.106 m/s difference between sweep and response in both arms.
- **Rolling 12, 22 players.** Both saw the ball at tick zero. Without a previous sample the estimated speed was zero. At 50 ms both estimated 3.771 m/s and asked to receive. At 0.5 s the receiver had covered 0.600 m versus 0.440 m along the line. First touch changed from the receiver at 0.576941 s to the defender at 0.621409 s. The original receiver also lost the next touch. Winning the first race does not prove possession.
- **Rolling 25.** Both got control. The original receiver needed one touch at 0.650130 s. The trial needed a touch at 0.789903 s and 11 more through 0.950000 s. In rolling 16 the maximum consecutive change in sweep velocity over the half second rose from 2.473 to 3.538 m/s. This measures the retained step chords, excluding the private recoil continuation inside a step.

## Repeat

One clean pass through the four panels and both principal conditions at `1020080` used 60.1 CPU seconds with the checks below. Summaries from the new passes and rolling challenges were byte-identical with and without the detailed trace. This timing includes diagnostics, repeated runs and file output.

Use Node 24. Export the exact engine without switching branches or editing the running game. Change `rev` to the full development SHA above to rerun the original two panels. Add `brake` and `taper` to the mode list to isolate each factor.

```bash
source cloud/env.sh
rev=1020080fb73fd020c7aa9bde13584ee8d4e9c241
mkdir -p artifacts/contact
d=$(mktemp -d artifacts/contact/receipt-XXXXXX)
git archive "$rev" src package.json | tar x -C "$d"
mkdir -p "$d/research/contact"
cp research/contact/*.{mjs,ts} "$d/research/contact/"
(
  cd "$d" || exit 1
  for set in challenge rolling initial varied; do
    for mode in control both; do
      nice -n 16 node --single-threaded research/contact/receipt.mjs "$set" "$mode" || exit 1
    done
  done
)
```

Each summary in `$d/artifacts/contact/receiving/` keeps both directions. Use `--save` to retain the first direction's requested and applied commands, observations, frames, 120 Hz sweeps and ordered impulse records as compressed JSON. The uninstrumented replay and the reversed starting roster are checked independently. Replaying the small requests with 22 checks the same physical player and boot positions, ball path and ordered impulses. Separately `free` lets the same active players see the expanded group.

`initial` and `varied` are development examples. The other starts have also been inspected. Use new situations to judge a later change. Run headless without altering a replay, a shared checkpoint or the 11v11 fixtures.

## Did the pass miss or did we stop watching?

In moving start 21, Home 9 touches the pass at **3.680288 s**. The recording stops at 3.8 s. Control arrives at **3.883333 s**. A drill that requires half a second to judge control leaves this pass out.

- `receiverTouched` (JSON `met`) counts a delivery to the receiver within the original recording. Contact order and the pass requirement above still apply.
- `assessed` (JSON `arrived`) keeps the original sample with at least 0.5 s of follow-up. Without `--finish`, a late touch can have `met: true`, `arrived: false` and unknown control.
- `--finish` records an extra 0.5 s so every such touch can be assessed. The original last step still limits eligibility. A later pass or first touch cannot enter the sample. `path` and `order` hash the original interval in both runs. The extended recordings go under `extended/`.

**Compare the approach.** Between `19a95b9` and `5cf9781` only the approach decision changed in the simulation. A runner can now allow for the roll of a freshly seen ball before getting in line. Same 24 moving starts, seed 2, one direction, 22 runners, up to three independent decision makers. These counts use the complete follow-up.

| Motor and build | Pass first | Receiver next | Control | Clean | Repeats | Peak change in boot velocity (m/s) |
|---|---:|---:|---:|---:|---:|---:|
| Match, 19a95b9 | 7 | 6 | 6 | 6 | 6 | 2.455 |
| Match, 5cf9781 | 8 | 7 | 7 | 6 | 7 | 4.725 |
| Moving stroke, 19a95b9 | 6 | 6 | 5 | 5 | 4 | 2.984 |
| Moving stroke, 5cf9781 | 7 | 7 | 7 | 6 | 6 | 4.371 |

**The unchanged clean total hides a gain and a loss.** In start 21 Home 7 originally carried. The first changed decision was at tick 19. The ball was visible, the player was chasing and the swing request was zero. The approach target shifted (+415, +55) mm in pitch XY. A pass left at 2.838285 s. The receiver controlled it cleanly, then touched again at 3.920853 s. At 3.950 s the receiver switched from holding to chasing. The turn reversed from +6 to −6 rad/s within one step. The boot velocity changed by 4.725 m/s despite only 0.075 m/s of root velocity change. Neither step had a swing or recoil. The reversal followed control.

In start 22 the same kind of target shift (+414, +44) mm preceded a different release. Control came sooner, at 2.783333 s instead of 2.816667 s. But now the receiver needed two extra touches first. In the 22-player stroke trial start 21 also arrived late (3.534705 s) and start 22 needed three extra touches. In the three-player match trial it was the **older** start 11 that needed more time (3.335986 s). A larger sample of assessments alone cannot establish a better motor.

Across these two builds and motors, the original and extended recordings agreed on 87,552 physics steps, 36,960 private observations and 634 ordered impacts in the original window. Every earlier summary field reproduced on the default run. Rotations were checked separately. The two modes also agreed on all eligible earlier results in the 24 challenge and 36 rolling starts on `5cf9781` and `d396831`, and the 15 starts in the turn comparison on `d396831`. The later build still had the late arrival at 21. In its rolling comparison one new control (16) replaced a loss (20). These are inspected drills, separate from autonomous 11v11.

### Reproduce the late touch

Use the export above with `rev` set to each of `19a95b952b7aeb29822e75104fb48a34111c80bd` and `5cf9781e9efea760fa21871a15942418fc6f9e54`. From inside each export, run

```bash
for motor in control run-rearm; do
  nice -n 16 node --single-threaded research/contact/receipt.mjs moving "$motor" --save
  nice -n 16 node --single-threaded research/contact/receipt.mjs moving "$motor" --save --finish
done
```

Compare `moving/control.json` with `moving/extended/control.json` for `sign=1`, `j=21`, `free`. To repeat the other checks use both modes without `--save` on `challenge control` and `rolling control` at the second build and `d396831e7455b91166f191b24d1244648f6c64ca`. On the latter also run `moving control` and `initial run-body --react`. The 20 commands used 240.4 CPU seconds on one low-priority worker, excluding the offline file comparison. No new autonomous seed or model fit.
