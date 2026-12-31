import os
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import numpy as np

import knockout
from adapt import switch_games
from common import BASELINE, Bridge, fixed_dna, switching, team, versus, with_genes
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
    def test_knockout_reuses_both_opponents_only_with_a_cache(self):
        args = ["knockout.py", "--team", str(knockout.SPECS / "main-g040.json"), "--tag", "test", "--count", "1"]
        # One opening, both sides. The intact team plays the baseline and the variant plays both.
        with (TemporaryDirectory() as folder, patch.dict(os.environ, RL08_SANDBOX="1", RL_WORKERS="1", FM_RL_CACHE_DIR=folder),
              patch.object(knockout, "HERE", Path(folder)), patch.object(knockout, "searched_genes", return_value=["range"]),
              patch("sys.argv", args), patch("common.ledger") as ledger, patch("builtins.print")):
            report = Path(folder) / "evidence" / "knockout-test.json"
            knockout.main()
            first = report.read_bytes()
            self.assertGreater(ledger.call_args.args[3], 0)
            report.unlink()
            knockout.main()
            ledger.assert_called_with("knockout", 6, 60, 0, tag="test")
            self.assertEqual(report.read_bytes(), first)
            del os.environ["FM_RL_CACHE_DIR"]
            knockout.main()
            self.assertGreater(ledger.call_args.args[3], 0)
            self.assertEqual(report.read_bytes(), first)

    def test_only_fixed_lever_evaluations_reuse_matches(self):
        dna = with_genes(wait=.6)
        us = team("wait", dna)
        self.assertFalse(fixed_dna(switching("switch", dna, dna)["modules"][0]))
        module = us["modules"][0]
        self.assertFalse(fixed_dna(dict(module, module="other.ts")))
        self.assertFalse(fixed_dna(dict(module, params={"dna": dna, "noise": 1})))
        with TemporaryDirectory() as folder, patch.dict(os.environ, FM_RL_CACHE_DIR=folder), Bridge(1) as bridge:
            def play(**options):
                return versus(bridge, us, BASELINE, [848000000], seconds=1, **options)["results"]

            first = play(reuse_fixed=True)
            self.assertTrue(all(r["ms"] > 0 for r in first))
            cpu = bridge.cpu_seconds
            again = play(reuse_fixed=True)
            self.assertEqual(again, [dict(r, ms=0) for r in first])
            self.assertEqual(bridge.games, 4)
            self.assertEqual(bridge.cpu_seconds, cpu)
            dna["wait"] = .3
            self.assertTrue(all(r["ms"] > 0 for r in play(reuse_fixed=True)))
            self.assertTrue(all(r["ms"] > 0 for r in play()))
            self.assertTrue(all(r["ms"] > 0 and "events" in r for r in play(reuse_fixed=True, events=True)))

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
