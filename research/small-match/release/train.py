"""Train from real forks of the 3v3 engine. Only differences teach a preference."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from itertools import groupby
import json
import os
from pathlib import Path
import subprocess
import torch
from torch import nn

LAB = Path(__file__).parent
ORDER = [i for pair in zip(range(80, 224), range(224, 368)) for i in pair] + list(range(368, 512))
NAMES = ['full', 'body', 'linear']
torch.set_num_threads(1)
torch.use_deterministic_algorithms(True)


def records(paths):
    raw = {}
    for path in paths:
        with path.open('rb') as src:
            for line in src:
                if not line.endswith(b'\n'):
                    break  # a sampler may be writing the next game
                seed = json.loads(line)['seed']
                if seed in raw:
                    raise ValueError(f'Duplicate seed {seed}')
                raw[seed] = line
    if not raw:
        return {}
    result = subprocess.run(['node', str(LAB / 'inputs.ts')], input=b''.join(raw.values()),
                            stdout=subprocess.PIPE, check=True)
    games = [json.loads(s) for s in result.stdout.splitlines()]
    return {g['seed']: g['entries'] for g in games}


def examples(data, seeds):
    rows = [e for seed in seeds for e in data[seed]]
    x = torch.tensor([e['body'] + e['context'] for e in rows], dtype=torch.float64)
    y = torch.tensor([[k == 'direct' for k in e['outcomes']] for e in rows], dtype=torch.int64)
    return x, y, len(rows[0]['body'])


def network(name, width):
    torch.manual_seed(723)
    model = nn.Sequential(nn.Linear(width, 3)) if name == 'linear' else nn.Sequential(
        nn.Linear(width, 16), nn.ReLU(), nn.Linear(16, 3))
    nn.init.zeros_(model[-1].weight)
    nn.init.zeros_(model[-1].bias)
    return model.double()


def export(model):
    return dict(size=model[0].in_features, layers=[
        dict(w=layer.weight.tolist(), b=layer.bias.tolist()) for layer in model if isinstance(layer, nn.Linear)])


def collect(folder, data, seeds):
    """Fill one round from missing openings, using two CPU workers at most."""
    missing = sorted(set(seeds) - data.keys())
    if not missing:
        return

    def sample(group):
        first, count = group[0], len(group)
        path = folder / f'train-batch-{first}-{count}.jsonl'
        with path.with_suffix('.tmp').open('wb') as dest:
            subprocess.run(['node', str(LAB / 'sample.ts'), str(first), str(count),
                            'go', 'delay', 'reconsider'], stdout=dest, check=True)
        path.with_suffix('.tmp').replace(path)
        return path

    blocks = [[seed for _, seed in group]
              for _, group in groupby(enumerate(missing), key=lambda p: p[1] - p[0])]
    if os.environ.get('FM_COMPUTE_SLOT'):
        paths = [sample(block) for block in blocks]
    else:
        with ThreadPoolExecutor(max_workers=2) as workers:
            paths = list(workers.map(sample, blocks))
    generated = records(paths)
    if sorted(generated) != missing:
        raise ValueError('Incomplete practice round')
    data.update(generated)


def train(folder, rounds=None):
    folder.mkdir(exist_ok=True, parents=True)
    data = records(sorted(folder.glob('train-*.jsonl')))
    if set(data).difference(ORDER):
        raise ValueError('Unexpected training seed')
    count = next((i for i, s in enumerate(ORDER) if s not in data), len(ORDER)) // 16 * 16
    if rounds is not None:
        count = rounds * 16
        collect(folder, data, ORDER[:16])
    if count == 0:
        raise ValueError('Need at least 16 complete practice games')
    x, _, body = examples(data, ORDER[:16])
    models = {n: network(n, body if n == 'body' else x.shape[1]) for n in NAMES}
    opts = {n: torch.optim.AdamW(m.parameters(), lr=.008, weight_decay=.025) for n, m in models.items()}
    saved = folder / 'practice.pt'
    history = []
    if saved.exists():
        previous = torch.load(saved, map_location='cpu', weights_only=True)
        history = previous['history']
        old_x, old_y, _ = examples(data, ORDER[:len(history) * 16])
        if 'inputs' in previous and not (torch.equal(old_x, previous['inputs']) and
                                         torch.equal(old_y, previous['outcomes'])):
            raise ValueError('Saved observations or outcomes changed. Use a fresh output folder.')
        for n, m in models.items():
            m.load_state_dict(previous['models'][n])
            opts[n].load_state_dict(previous['opts'][n])
    if count < len(history) * 16:
        raise ValueError('Restore the original practice games before resuming')
    for n_games in range(16 * (len(history) + 1), count + 1, 16):
        collect(folder, data, ORDER[n_games-16:n_games])
        x, y, _ = examples(data, ORDER[:n_games])
        # Each informative decision has two winning/losing pairs with three options.
        row, win, loss = (y[:, :, None] > y[:, None, :]).nonzero(as_tuple=True)
        if len(row) == 0:
            raise ValueError('No outcomes distinguish these actions')
        stats = dict(games=n_games, opportunities=len(y), informative=len(row)//2,
                     direct=y.sum(0).tolist(), models={})
        for name, m in models.items():
            inputs = x[:, :m[0].in_features]
            opt = opts[name]
            for _ in range(8):
                scores = m(inputs)
                objective = nn.functional.softplus(scores[row, loss] - scores[row, win]).mean()
                opt.zero_grad(set_to_none=True)
                objective.backward()
                opt.step()
            with torch.no_grad():
                scores = m(inputs)
                selected = scores.argmax(1)
                value = nn.functional.softplus(scores[row, loss] - scores[row, win]).mean()
                stats['models'][name] = dict(loss=value.item(), direct=int(y.gather(1, selected[:, None]).sum()),
                                            choices=selected.bincount(minlength=3).tolist())
        history.append(stats)
        (folder / f'round-{n_games:03}.json').write_text(json.dumps({n: export(m) for n, m in models.items()}))
        torch.save(dict(history=history, inputs=x, outcomes=y, models={n: m.state_dict() for n, m in models.items()},
                        opts={n: opt.state_dict() for n, opt in opts.items()}), saved.with_suffix('.tmp'))
        saved.with_suffix('.tmp').replace(saved)
        print(json.dumps(stats), flush=True)
    (folder / 'history.json').write_text(json.dumps(history, indent=2) + '\n')


def select(folder):
    data = records([folder / 'validation.jsonl'])
    if set(data) != set(range(1001, 1097)):
        raise ValueError('Validation requires exactly seeds 1001–1096')
    x, y, _ = examples(data, range(1001, 1097))
    best = {}
    curve = []
    for games in range(16, 433, 16):
        nets = json.loads((folder / f'round-{games:03}.json').read_text())
        scores = {}
        for key in NAMES:
            net = nets[key]
            v = x[:, :net['size']]
            for i, layer in enumerate(net['layers']):
                if i:
                    v = v.relu()
                v = nn.functional.linear(v, torch.tensor(layer['w'], dtype=x.dtype),
                                         torch.tensor(layer['b'], dtype=x.dtype))
            picks = v.argmax(1)
            score = int(y.gather(1, picks[:, None]).sum())
            scores[key] = score
            if key not in best or score > best[key]['direct']:
                best[key] = dict(name=key, games=games, direct=score, net=net)
        curve.append(dict(games=games, **scores))
    choice = max(NAMES, key=lambda k: (best[k]['direct'], -best[k]['games']))
    report = dict(opportunities=len(y), fixed=y.sum(0).tolist(), selected=choice, best=best, curve=curve)
    (folder / 'selection.json').write_text(json.dumps(report) + '\n')
    print('Validation', len(y), report['fixed'], choice, [(k, m['games'], m['direct']) for k, m in best.items()])


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=['train', 'select'])
    parser.add_argument('folder', type=Path, nargs='?', default=Path('artifacts/release'))
    parser.add_argument('--rounds', type=int, choices=range(1, 28),
                        help='Generate missing practice games and continue until this round')
    args = parser.parse_args()
    if args.command == 'train':
        train(args.folder, args.rounds)
    else:
        select(args.folder)
