import unittest

import numpy as np

from adapt import switch_games
from league import meet


class Matches:
    workers = 1

    def __init__(self):
        self.counts = []

    def run(self, jobs):
        self.counts.append(len(jobs))
        return [{"score": [int(j["home"]["label"][0]) + j["seed"], int(j["away"]["label"][0])],
                 "seconds": j["seconds"]} for j in jobs]


class LeagueBatchTest(unittest.TestCase):
    def test_scores_across_batches(self):
        teams = [{"label": "7"}, {"label": "9"}]
        opponents = [{"label": "1"}, {"label": "2"}]
        openings = [4, 1, 6, 2, 7]
        expected = np.array([[[[team - rival + seed, team - rival - seed] for seed in openings]
                              for rival in (1, 2)] for team in (7, 9)])
        bridge = Matches()
        league = meet(bridge, teams, opponents, openings)
        self.assertEqual(bridge.counts, [32, 8])
        np.testing.assert_array_equal(league, expected.reshape(2, 2, 10))

        args = (teams, [("1", "2"), ("2", "1")], {"1": {}, "2": {}}, openings)
        train, empty = switch_games(bridge, *args, keep_results=False)
        self.assertEqual(empty, [])
        np.testing.assert_array_equal(train, expected)
        evaluation, raw = switch_games(bridge, *args)
        np.testing.assert_array_equal(evaluation, train)
        self.assertEqual(len(raw), 40)
        self.assertEqual(raw[32], {"score": [10, 2], "seconds": 120})
        self.assertEqual(bridge.counts, [32, 8] * 3)
