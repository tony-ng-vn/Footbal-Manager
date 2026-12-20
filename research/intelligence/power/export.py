"""Export a numeric copy of the winning model, checking it against the locked recipe."""
import hashlib
import json
import sys

import numpy as np
from fit import LAB, ROOT, SPEEDS, choices, design, fit, load
from sklearn.ensemble import HistGradientBoostingRegressor

sys.path.insert(0, str(LAB.parent/"stopping"))
from fit_choice import parameters

locked = json.loads((LAB/"results/selection.json").read_bytes())
assert locked["winner"] == "crossing"
assert hashlib.sha256((LAB/"fit.py").read_bytes()).hexdigest() == locked["fitSHA256"]
training, labels = load(101000, 4000, True)
reference = fit("crossing", training, labels)
# Refit only the selected regressor, retaining the estimator for export.
learner = HistGradientBoostingRegressor(max_iter=100, max_leaf_nodes=15, min_samples_leaf=40,
    l2_regularization=3, early_stopping=False, random_state=17)
learner.fit(design(training, True), (labels[:,1:,0]-labels[:,:1,0]).ravel())

for first, count in [(110000,800), (260000,8000), (270000,2000), (280000,2000)]:
    x, _ = load(first, count)
    values = learner.predict(design(x, True)).reshape(count, -1)
    np.testing.assert_array_equal(values, reference(x))
    (ROOT/f"choices-{first}.json").write_text(json.dumps(choices(values).tolist())+"\n")
payload = dict(speeds=SPEEDS.tolist(), **parameters(learner))
(ROOT/"power.json").write_text(json.dumps(payload,separators=(",",":"),allow_nan=False)+"\n")
