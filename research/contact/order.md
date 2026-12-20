# Can changing the roster change last touch?

**Yes on the original solver.** Exchanging array positions changed the last player in 28 of 638 controlled starts. The paired sums on the 11v11 development branch eliminated all 28. They also reassigned credit in some existing ties. These are deliberately difficult drills. They say nothing about how often this happens in matches.

## What changed

Compare `ee6526ff473aa1aad699ea03483d64d67cd2adba` before both edits to `b1fd455a54c3a8637a435e619d0d88c13f7ae4f4`. The only runtime difference is `src/small-match/rules/compression.ts`. Integration owns that change. This directory only measures it.

In the original coupled solve, adding two boot responses to the incoming velocity one after the other rounds twice. Reversing the inputs sometimes reverses a tiny difference in the strengths. That difference determines who touched last. Ordering by world coordinates instead changed credit on 8 of 422 tests when the teams turned around. The second edit adds the two responses together first. For more constraints it pairs the two extremes along each axis, working inwards. The rule that orders contacts by strength and then ID stays in place.

Start each drill from the same previous touch. Permute players and boots together. Compare every permutation of the two or three active players, retaining the engine's original sequence of impulses. Check the original order directly without instrumentation as well. One CPU, seed 2. Within each build the original and reversed roster checks matched their own small-group equivalents at 3, 6 and 22 players for every moving start. The extra runners move in lanes outside the contest. The 422 squeezes also have a 180° rotation check, with four repeated across sizes. No autonomous openings or training.

| Starts | Misses on both | Last player changed on reordering, before → after | Simultaneous decisions | Last player changed between builds, fixed order | Clear decisions |
|---|---:|---:|---:|---:|---:|
| 422 opposing from contact | 0 | 8 → 0 | 2,532 | 49 | 2,068 |
| 168 moving | 48 | 16 → 0 | 2,542 | 21 | 1,417 |
| 48 later with sidespin | 12 | 4 → 0 | 742 | 5 | 490 |

Exclude 24 other moving starts with boots already penetrating the ball. Each decision counts one solve with at least two recorded impulses. A single start can have several. The reordering column compares permutations **within** each build. The last three compare the original roster **across** builds. None of the 422 rotated squeezes changed last player or ball path on either of the two measured revisions.

**75 changes across 65 starts, including 71 changes of team.** All 75 had the same participants and time. The largest difference between their two strongest impulses on either build was 3.056 × 10⁻¹⁵ N s. No winner changed in 3,975 decisions with a gap over 10⁻¹² N s on either side. Lowering this reporting threshold to 10⁻¹⁴ still gives zero changes in 4,054. No such threshold enters the game. The optional research recorder takes the solver's original velocity-change magnitudes in m/s, subtracts the top two, then multiplies by 0.43 kg. Recomputing their lengths from the rounded ball velocity would lose the distinction.

**With offside enabled** on all 22-runner starts, both builds produced 54 whistles at the same times for the same team. Two changed the named offender. In the later sample, indices 32 and 36, Home 4 became Home 6. At 2.57 m/s, −1.64 rad, 90 mm clearance and 7.3 rad/s sidespin the order at 0.036894273 s changed from Away 5, Home 6, Home 4 to Away 5, Home 4, Home 6. A whistle can stop play partway through a group. The report retains the played prefix length, player order and original step and fraction. Only published contacts count toward last touch.

## When the whistle falls on a shared touch

In start 32 of `later --offside`, Home 4, Home 6 and Away 5 hit together at 0.053751276 s. Home 6 was offside. The older engine published the first two impulses. The newer engine publishes all three in that order, then the same whistle. The recorder checks the offender against the published members of that solve. A different impact in the same 120 Hz step cannot explain the call.

Run the same observer on both engines with offside enabled. Use seed 2, one low-priority CPU and 22 runners per drill. Count each start once, excluding permutations.

| Starts | Published contacts, old → new | Resolved but unpublished, old → new | Offside calls | Starts with a shared hit | Misses |
|---|---:|---:|---:|---:|---:|
| 422 squeezes | 5,064 → 5,064 | 0 → 0 | 0 | 422 | 0 |
| 168 moving | 3,775 → 3,791 | 34 → 0 | 36 | 120 | 48 |
| 48 later | 683 → 687 | 19 → 0 | 18 | 32 | 12 |

From `5a8cbca` to `4fcf337`, all 20 previously omitted members of simultaneous groups appear in the event stream. The solver no longer computes the other 33 post-whistle impulses. All 54 calls kept the same player, team and time. Reordering the active players changed no results within either build. These controlled starts cannot estimate whistle frequency in a match.

```bash
source cloud/env.sh
mkdir -p artifacts/contact
for rev in 5a8cbcaaec9d296fd40677504e555a5db006f06b 4fcf337c5c14a77696678209720cd2acef54d55d; do
  d=$(mktemp -d "$PWD/artifacts/contact/whistle-$rev-XXXXXX")
  git archive "$rev" src package.json | tar -xC "$d"
  mkdir "$d/research"
  cp -R research/contact "$d/research/"
  for panel in squeeze moving later; do
    (cd "$d" && nice -n 16 node --single-threaded research/contact/order.mjs "$panel" baseline --offside) || exit 1
  done
done
```

## Cost and repeatability

The [strict rolling check](receiving.md) failed at `receipt.mjs:179` on the original reversed roster. It includes individual unrounded impulses. All 72 runs including rotations passed on the paired solver. The receiving result on regulation was 32 first arrivals and 15 clean controls out of 36 before rotation. The extra sidespin and angled cases above use the ordinary motor.

| 22 moving players, CPU ms per simulated second | Before p50 / p95 | After p50 / p95 |
|---|---:|---:|
| Approach and pass | 2.40 / 7.56 | 2.48 / 7.47 |
| Higher-speed request | 2.27 / 4.22 | 2.25 / 4.00 |
| Opposing pressure, 328 impulses | 5.65 / 13.59 | 5.84 / 12.60 |
| Three approaching, drifting ball, 92 impulses | 22.58 / 47.35 | 56.63 / 95.62 |
| Three approaching, centred ball, 75 impulses | 17.81 / 27.76 | 47.38 / 71.57 |

Node 24.22.3, one pinned CPU, three processes per build per set, each with four warm-ups and 20 timed batches of four. Time includes simulation and replay, excluding graphics and inspection. Ordinary drills use offside. The last two deliberately disable it so pressure continues for the full 250 ms. They expose the cost of repeated three-way sorting. Directly selecting the extremes and middle for three terms in a separate prototype reduced those medians to 23.74 and 19.25. All moving and sidespin records matched the paired solver including individual strengths. No runtime code from that trial is included here.

**The pressure replay hash changed.** At 0.310997514 s, event 4, upward speed was 7.27 × 10⁻¹⁷ m/s before and zero after. Ground and flight take different paths. Across all 328 impulses player order stayed identical. Peak sampled ball position delta was 3.55 nm, peak velocity delta 1.26 × 10⁻⁶ m/s and maximum contact time shift 6.67 × 10⁻¹⁶ s. A stable result under reordering does not guarantee an old recording can be resumed on a new build.

## Reproduce

Fetch the development history first if the named revisions are missing. Run from the repository root. The loop uses a disposable export of each engine and the current inspection tools. Each invocation is a single process. Use a new output label when changing inputs. Each clock run below gives 20 batches. For the table we repeated it three times, pinning the process with `taskset -c 2`.

```bash
source cloud/env.sh
mkdir -p artifacts/contact
base=$(mktemp -d "$PWD/artifacts/contact/compare-XXXXXX")
for rev in ee6526ff473aa1aad699ea03483d64d67cd2adba b1fd455a54c3a8637a435e619d0d88c13f7ae4f4; do
  d=$base/${rev:0:7}
  mkdir -p "$d/research"
  git archive "$rev" src package.json tests/eleven-feedback.test.ts | tar -xC "$d"
  cp -R research/contact "$d/research/"
  (
    cd "$d" || exit 1
    nice -n 16 node --test tests/eleven-feedback.test.ts
    for panel in squeeze moving later; do
      for flag in --regulation --offside; do
        nice -n 16 node --single-threaded research/contact/order.mjs "$panel" sample "$flag" || exit 1
      done
    done
    nice -n 16 node --single-threaded research/contact/cost.mjs original --regulation
    nice -n 16 node --single-threaded research/contact/cost.mjs original --regulation --crowded
    # The old build fails the strict reversed-roster comparison here.
    nice -n 16 node --single-threaded research/contact/receipt.mjs rolling run-rearm --save
  )
done
for panel in squeeze moving later; do
  for suffix in "" -offside; do
    node research/contact/order-diff.mjs "$base"/{ee6526f,b1fd455}/artifacts/contact/order-"$panel"-sample"$suffix".json
  done
done
```

Omit the final flag from `order.mjs` to use the local small pitch without the 11v11 module. The replay and its contact data are unchanged by inspection.
