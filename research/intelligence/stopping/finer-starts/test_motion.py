"""Check both timing grids with synthetic observations and outcomes."""
import json
import unittest
from unittest.mock import Mock, patch

import numpy as np

import motion
from forecast import features


class OpeningPlanTest(unittest.TestCase):
    def setUp(self):
        pace = patch("forecast.read", return_value=[[.8, .25, 12]])
        pace.start()
        self.addCleanup(pace.stop)
        self.view = np.array([[.7, .3, .24, .3, .1, -.4]])

    def test_same_opening_and_signed_gains_for_two_fits(self):
        labels = np.zeros((1, 5, 21), dtype=np.uint8)
        labels[0, :2, 0] = 1
        labels[0, :5, 1] = 1
        labels[0, :4, 20] = 1
        with patch.object(motion, "ensemble", wraps=motion.ensemble) as train:
            models, hashes = motion.fit(self.view, labels)
        fine, coarse = train.call_args_list
        x = np.column_stack((self.view, features(self.view)[:, 0, 6]))
        target = np.array([[0, .6] + [-.4] * 18 + [.4]])
        for call, gains in [(fine, target), (coarse, target[:, ::2])]:
            np.testing.assert_array_equal(call.args[0], x)
            np.testing.assert_allclose(call.args[1], gains)
        self.assertEqual(set(hashes), {"fine", "coarse"})
        for group in hashes.values():
            self.assertEqual(list(group), ["17", "41", "73"])
        self.assertEqual(motion.choose(models, self.view), dict(fine=[1], masked=[20], coarse=[20]))

    def test_mask_the_mean_scores_and_break_ties_at_the_first_physical_tick(self):
        a, b = np.eye(21), np.eye(21)
        a[1, 1] = 2
        b[1, 1], b[1, 8] = 0, 2
        a[2, 4] = b[2, 4] = 1
        models = {"fine": [Mock(), Mock()], "coarse": [Mock()]}
        models["fine"][0].predict.return_value = a
        models["fine"][1].predict.return_value = b
        models["coarse"][0].predict.return_value = np.eye(11)[np.arange(21) % 11]
        choices = json.loads(json.dumps(motion.choose(models, self.view.repeat(21, axis=0))))
        self.assertEqual(choices["fine"], list(range(21)))
        self.assertEqual(choices["masked"][::2], choices["fine"][::2])
        self.assertEqual(choices["masked"][1::2], [8] + [0] * 9)
        self.assertEqual(choices["coarse"], [2 * (t % 11) for t in range(21)])
        for model in models["fine"]:
            model.predict.assert_called_once()

    def test_reject_extra_sightings_hidden_fields_and_malformed_labels(self):
        for bad in (np.zeros((1, 2, 6)), np.zeros((1, 7)), np.full((1, 6), np.nan)):
            with self.assertRaises(ValueError):
                motion.choose({}, bad)
        for bad in (np.zeros((1, 4, 21)), np.zeros((1, 5, 11)), np.full((1, 5, 21), 2)):
            with self.assertRaises(ValueError):
                motion.fit(self.view, bad)


if __name__ == "__main__":
    unittest.main()
