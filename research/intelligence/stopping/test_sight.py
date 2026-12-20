"""Check the timing experiment without a simulator, a model file or held-out data."""
import json
import unittest
from unittest.mock import Mock, patch

import numpy as np

import sight
from forecast import features


class SightTest(unittest.TestCase):
    @patch("forecast.read", return_value=[[.8, .25, 12]])
    def test_views_and_absolute_choices(self, _):
        views = np.array([[[.7, .3, .22, .5, .1, -.5],
                           [.7, .3, .23, .4, .2, -.4],
                           [.7, .3, .24, .3, .3, -.3]]] * 2)
        scores = np.zeros((2, 9))
        scores[1, 8] = 1
        models = {key: [Mock()] for key in ("current", "early", "recent")}
        for group in models.values():
            group[0].predict.return_value = scores
        choices = sight.choose(models, views)
        self.assertEqual(json.loads(json.dumps(choices)), dict.fromkeys(
            ("current", "early", "recent", "backcast"), [2, 10]))

        # Reconstruct the original early.py feature layout independently.
        first, recent, now = views.transpose(1, 0, 2)
        base = np.hstack((now, features(now)[:, 0, 6:7]))
        for name, previous in [("current", now), ("early", first), ("recent", recent)]:
            actual = models[name][0].predict.call_args_list[0].args[0]
            np.testing.assert_array_equal(actual, np.hstack((base, now[:, 2:] - previous[:, 2:])))
        backcast = models["early"][0].predict.call_args_list[1].args[0]
        expected = np.tile([.2 * 1.8 / 20, -.2 * 1.8 / 8, 0, 0], (2, 1))
        np.testing.assert_allclose(backcast, np.hstack((base, expected)))

    def test_rejects_future_sightings_extra_fields_and_nonfinite_values(self):
        for bad in (np.zeros((2, 4, 6)), np.zeros((2, 3, 7)), np.full((2, 3, 6), np.nan)):
            with self.assertRaises(ValueError):
                sight.choose({}, bad)

    def test_training_requires_matched_openings_and_binary_labels(self):
        rows = [dict(seed=101000, runTicks=t, x=[[1.] * 6] * 11, y=[0, 0, 1] + [0] * 8)
                for t in (0, 4, 8, 12, 16)]
        openings = range(101000, 101001)
        views, target = sight.training(rows, openings)
        self.assertEqual(views.shape, (5, 3, 6))
        np.testing.assert_array_equal(target, [[0] + [-1] * 8] * 5)
        for error in [dict(seed=101001), dict(runTicks=12), dict(y=[0] * 10 + [2]),
                      dict(x=[[2.] * 6] * 11)]:
            with self.assertRaises(ValueError):
                sight.training(rows[:-1] + [rows[-1] | error], openings)
        with self.assertRaises(ValueError):
            sight.training(rows[:-1], openings)


if __name__ == "__main__":
    unittest.main()
