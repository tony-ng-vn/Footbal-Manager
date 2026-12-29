# Reproducing the later-window comparison

Work from the research worktree root with Node 26.15.0. Use the pinned engine from the [protocol](windows-protocol.md). The data loader accepts raw JSONL or gzipped JSONL, sorts records by seed, checks all assigned seeds including misses, and rejects duplicate decision prefixes. Each row is one match. Outcomes follow the menu order in the model. Each action has cumulative 1, 3 and 5 minute outcomes followed by a separate two minutes. The policy sees only the decision state.

## Check the saved results

The script refits only on the training rows and checks the exact model before reading validation rows. These commands do not start a match or allow network access. Use a fresh output directory.

```sh
set -eo pipefail
lab=research/tactical-assistant
data="$lab/study2"
run=$(mktemp -d)
python3 tools/compute.py --status
~/.local/bin/agent-process run --name tactical-check-fit --ttl 3900 -- \
  python3 tools/compute.py --short --wait 3600 -- \
  node --permission --allow-fs-read=. "$lab/baseline.ts" train "$data" later > "$run/model.json"
cmp "$data/model.json" "$run/model.json"
node --permission --allow-fs-read=. "$lab/baseline.ts" evaluate "$data" later "$data/model.json" \
  | cmp - "$data/results.json"
```

## Regenerate the simulations

Use the [pinned engine instructions](README.md#replay-the-original-engine) first. Run each split separately in a fresh directory. Freeze the model from the training rows before evaluating the other two groups. These are already observed seeds for future research. Use new ones for any new policy.

```sh
set -eo pipefail
lab=research/tactical-assistant
run=$(mktemp -d)
python3 tools/compute.py --status
for split in train familiar changed
do
  ~/.local/bin/agent-process run --name "tactical-later-$split" --ttl 7200 -- \
    python3 tools/compute.py --wait 3600 -- nice -n 6 \
    node --permission --allow-fs-read=. "$lab/collect.ts" "$split" later \
    > "$run/$split.jsonl"
  if [ "$split" = train ]; then
    ~/.local/bin/agent-process run --name tactical-later-fit --ttl 3900 -- \
      python3 tools/compute.py --short --wait 3600 -- \
      node --permission --allow-fs-read=. --allow-fs-read="$run" "$lab/baseline.ts" train "$run" later \
      > "$run/model.json"
    cmp "$lab/study2/model.json" "$run/model.json"
  fi
done
node --permission --allow-fs-read=. --allow-fs-read="$run" "$lab/baseline.ts" evaluate "$run" later "$run/model.json" \
  | cmp - "$lab/study2/results.json"
```

For an interrupted collection, first verify that the previous process has stopped and identify complete JSON lines from the same split, code and protocol. Keep the original raw file. Pass its path after `later` in the collector command, granting Node read access to its directory if needed. Redirect to a separate new file. The collector skips the recorded seeds. Concatenate both files into a fresh split file for validation. A seed without an eligible window is a completed record.
