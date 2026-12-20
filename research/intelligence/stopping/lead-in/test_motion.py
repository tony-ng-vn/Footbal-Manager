"""Exercise the motion comparison on synthetic sightings and labels."""
import json
import unittest
from unittest.mock import Mock, patch

import numpy as np

import motion
from forecast import features

POLICIES = ("position", "early", "recent", "velocity")


class MotionTest(unittest.TestCase):
    def setUp(self):
        pace = patch("forecast.read", return_value=[[.8, .25, 12]])
        pace.start()
        self.addCleanup(pace.stop)
        self.views = np.array([[[14, 1, 2.04, .26, 0, 0],
                                [14, 1, 2.12, .04, 0, 0],
                                [14, 1, 2.16, -.14, -.7, 2.5]]]) / [20, 3, 20, 8, 6, 6]

    def test_round_each_position_before_subtraction_and_reflect_the_whole_crossing(self):
        x = motion.inputs(self.views)
        self.assertEqual(tuple(x), POLICIES)
        for key, (vx, vy) in zip(POLICIES, [(0, 0), (1, 2), (1, 1), (-.7, -2.5)]):
            expected = np.array([[14, 1, 2.2, .1, vx, vy]]) / [20, 3, 20, 8, 6, 6]
            np.testing.assert_allclose(x[key], np.column_stack((expected, features(expected)[:, 0, 6])))
        # A rounded zero uses the positive side, even for a negative true position.
        self.views[0, 2, 3] = -.04 / 8
        self.assertAlmostEqual(motion.inputs(self.views)["early"][0, 5], -.3 / .2 / 6)
        self.views[0, 2, 3] = .35 / 8
        self.assertAlmostEqual(motion.inputs(self.views)["position"][0, 3], .4 / 8)

    def test_no_unpermitted_measurement_reaches_the_gap_or_motion_features(self):
        base = motion.inputs(self.views)
        for index, columns, affected in [(0, slice(4, 6), set()), (1, slice(4, 6), set()),
                                         (2, slice(4, 6), {"velocity"}),
                                         (0, slice(2, 4), {"early"}), (1, slice(2, 4), {"recent"})]:
            other = self.views.copy()
            other[0, index, columns] += .02
            changed = motion.inputs(other)
            self.assertEqual({k for k in base if not np.array_equal(base[k], changed[k])}, affected)
        for step, metres in [(0, 2.16), (.05, 2.15), (.1, 2.2), (.2, 2.2)]:
            self.assertAlmostEqual(motion.inputs(self.views, step)["position"][0, 2], metres / 20)
        with self.assertRaises(ValueError):
            motion.inputs(np.zeros((1, 4, 6)))

    def test_one_signed_target_per_opening_averages_five_responses(self):
        labels = np.zeros((1, 5, 11), dtype=np.uint8)
        labels[0, :2, 0] = 1
        labels[0, :4, 10] = 1
        with patch.object(motion, "ensemble", return_value=[]) as train:
            motion.fit(self.views, labels)
        self.assertEqual(train.call_count, 4)
        for call in train.call_args_list:
            self.assertEqual(call.args[0].shape, (1, 7))
            np.testing.assert_allclose(call.args[1], [[0] + [-.4] * 9 + [.4]])
        for bad in (labels[:, :4], labels[:, :, 1:], labels + 1):
            with self.assertRaises(ValueError):
                motion.fit(self.views, bad)

    def test_choose_preserves_order_and_all_slots_including_immediate_ties(self):
        scores = np.eye(11)
        scores[0] = 0
        model = Mock()
        model.predict.return_value = scores
        models = {key: [model] for key in POLICIES}
        choices = motion.choose(models, self.views.repeat(11, axis=0))
        self.assertEqual(json.loads(json.dumps(choices)), dict.fromkeys(POLICIES, list(range(11))))


if __name__ == "__main__":
    unittest.main()
