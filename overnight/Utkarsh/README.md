# Separate contributor experiments

The [remote inventory](../receipts/friends-downloaded.json) pins 13 contributor branches at download time.
The two snapshots below contain their original research/rl subtrees and separate diffs for the match, tests and top-level README relative to f56db29.
The full commits are linked for reproduction.

- [Showcase source](https://github.com/tony-ng-vn/Footbal-Manager/tree/d014bdcdca22a93abadad86e6604927ffa6938a8), [research](rl-showcase/research/rl/SHOWCASE.md) and [match changes](rl-showcase/match-changes.patch).
- [Scanning source](https://github.com/tony-ng-vn/Footbal-Manager/tree/d5f7213d515f84e84166dfb4266920002986516e), [report](scan-rule/research/rl/experiments/10-scan-rule/REPORT.md) and [match changes](scan-rule/match-changes.patch).

Run those studies from their own original commits.
Their relative imports expect that layout.
Neither policy is enabled in the match at this branch's root.
