import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from resampling import bootstrap_sums  # noqa: E402


class Resampling(unittest.TestCase):
    def test_matches_full_draws_and_preserves_generator_state(self):
        for n, count in [(1, 7), (1001, 137), (4000, 33), (65537, 3)]:
            with self.subTest(n=n):
                net = np.linspace(-1.5, 1.5, n)
                counts = np.arange(n) % 7
                reference = np.random.default_rng(9)
                indices = reference.integers(0, n, size=(count, n))
                rng = np.random.default_rng(9)
                gains, totals = bootstrap_sums(rng, count, net, counts)
                np.testing.assert_array_equal(gains / n, net[indices].mean(1))
                np.testing.assert_array_equal(totals, counts[indices].sum(1))
                np.testing.assert_array_equal(rng.integers(100, size=9), reference.integers(100, size=9))

    def test_rejects_unpaired_columns(self):
        with self.assertRaises(ValueError):
            bootstrap_sums(np.random.default_rng(9), 10, np.ones(3), np.zeros(2))
