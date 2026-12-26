import unittest
from unittest.mock import patch

import numpy as np

import analyze


class Intervals(unittest.TestCase):
    def test_columns_match_independent_seed_draws(self):
        n = np.array([0, 1, 4, 5, 0])
        columns = [np.array([0, 1, -2, 1, 0]), np.array([0, -1, 0, 3, 0])]
        draws = np.random.default_rng(4).integers(0, len(n), size=(2000, len(n)))
        for net, entry in zip(columns, analyze.clustered_columns(columns, n), strict=True):
            rates = net[draws].sum(1) / np.maximum(1, n[draws].sum(1))
            np.testing.assert_array_equal(entry["boot95"], 100 * np.percentile(rates, [2.5, 97.5]))
        self.assertIsNone(analyze.clustered([0], [0]))

    def test_selection_keeps_every_used_statistic_without_resampling(self):
        window = {"arms": {"test": [1, 0, 1, 0, 0, 1, 0]}, "src": [0] * 7}
        rows = [{"seed": i, "windows": [window] * i} for i in (1, 2, 1, 0)]
        full = analyze.summarize(rows, "test")
        for entry in [full["reward"], *full["measures"].values()]:
            del entry["boot95"]
        with patch.object(analyze, "bootstrap_sums", side_effect=AssertionError):
            self.assertEqual(analyze.summarize(rows, "test", bootstrap=False), full)
