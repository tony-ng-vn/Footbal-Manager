"""Fit the difference in binary retention from each shoulder versus centre."""
import json
import sys
from pathlib import Path
from time import perf_counter

import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.tree import DecisionTreeRegressor

OUT = Path('artifacts/scanning')


def export_tree(estimator):
    tree = estimator.tree_
    return [
        [-1, tree.value[i, 0, 0].item(), -1, -1] if col < 0 else
        [int(col), float(tree.threshold[i]), int(tree.children_left[i]), int(tree.children_right[i])]
        for i, col in enumerate(tree.feature)
    ]


def fit(run):
    data = json.loads((OUT / f'practice-{run}.json').read_text())
    assert data['run'] == run and data['n'] == 6000
    a = np.asarray(data.pop('rows'), dtype=np.float64)
    x, y = a[:, :-1].astype(np.float32), a[:, -1]
    assert np.all(np.isfinite(x)) and np.all(np.isin(y, [-1, 0, 1]))
    assert x.shape[1] == len(data['columns']) and len(x) % 2 == 0
    data['changes'] = {str(i): int(np.sum(y == i)) for i in (-1, 0, 1)}
    models = {'constant': {'trees': [[[-1, float(y.mean()), -1, -1]]]}}
    check = x[::47]
    predictions = {'constant': [float(y.mean())] * len(check)}
    for name, estimator in [
        ('tree4', DecisionTreeRegressor(max_depth=4, min_samples_leaf=1000, random_state=run)),
        ('tree6', DecisionTreeRegressor(max_depth=6, min_samples_leaf=700, random_state=run)),
        ('forest', RandomForestRegressor(n_estimators=9, max_depth=7, max_features=.8,
                                        min_samples_leaf=500, n_jobs=1, random_state=run)),
    ]:
        estimator.fit(x, y)
        trees = getattr(estimator, 'estimators_', [estimator])
        models[name] = {'trees': [export_tree(t) for t in trees]}
        predictions[name] = estimator.predict(check).tolist()
    packet = dict(data, models=models, check=check.tolist(), predictions=predictions)
    (OUT / f'fits-{run}.json').write_text(json.dumps(packet, separators=(',', ':'), allow_nan=False) + '\n')
    print(run, data['changes'], {k: sum(map(len, m['trees'])) for k, m in models.items()})


if __name__ == '__main__':
    started = perf_counter()
    for seed in ([int(sys.argv[1])] if len(sys.argv) > 1 else [17, 41, 73]):
        fit(seed)
    print('Fit seconds', perf_counter() - started)
