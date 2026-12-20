# Match physics studies

Work on `feat/three-continuity` starts at [ffbabeb](https://github.com/tony-ng-vn/Footbal-Manager/commit/ffbabeb). The cloud simulation owner integrates `src/small-match/` and physics. The local viewer and Body Lab own rendering and rigging. Headless runs share the four available CPUs. Use a single low-priority worker for each isolated study, and at most four in total. Keep scratch worlds under `artifacts/` or in temporary copies. New controller training must be compared on the same physics as the existing controller.

## First question

Can an ankle yield to a ball pinned against another foot without moving the ball by hand, skipping impulses, or creating a second kick? Change just the response of an obstructed foot. Compare the current rigid trajectory, a yielding foot and a control with no opponent. Keep the player decisions, support, field and 120 Hz clock unchanged. A real contact can change every subsequent decision. Use identical incoming states in focused comparisons before comparing entire games.

- Start with symmetric and off-axis squeezes, an unopposed strike, pursuit of a rolling ball, and motion separating from contact. Check momentum direction, finite speed, displacement, repeated powered strikes and what happens after release. Distinguish an actual physical impulse from a football action. Never score a change by suppressing event logs.
- Use openings 1–64 for diagnosis. Measure actual boot/ball centre distance, minimum clearance and duration of penetration in live play at 120 Hz and in the displayed 20 Hz samples. The nominal contact distance is 21 cm. Below 11 cm the effective boot centre is inside the ball. Prioritize fewer severe overlaps and shorter penetration. Track the worst case as well as typical results. Inspect the busiest tenth of a second, peak ball speed, time in play, direct open-play control, shots, restarts, stalls, repeatability and runtime. The [first panel](../confirmation/README.md) exposed the problem. Those openings are never used for selection.
- Explore on 101–196 as necessary, then choose a candidate before using 2000–2127 for independent validation. Prefer the smallest change that improves the controlled cases and the rate of deep overlap on independent openings. Reject a candidate that adds audit failures, discontinuities, unstable acceleration or spurious new powered strikes. Review material tradeoffs in ordinary football before promotion. No particular score or success rate is a target.
- Reserve 6100–6163 for a final integrated check after a material change. Keep previously published studies tied to their original commits. No changes to parameters based on the final check.

## Parallel diagnostics

Separate working copies check isolated goal-frame collisions (development openings 361–424), turf integration against numerical or analytic references (synthetic fixtures) and braking and runner collisions (511–574). These are proposals. Each needs its own measured comparison and transfer checks before integration. This is a different simulator from the [2v1 timing study](../../experiments/README.md). Its final ranges and cached outcomes remain separate.
