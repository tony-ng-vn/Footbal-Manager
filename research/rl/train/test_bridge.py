import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bridge import Bridge, indexed_jobs, job, paired_fitness, paired_jobs


class BridgeTests(unittest.TestCase):
    def test_capacity_tracks_jobs_and_keeps_order(self):
        team = {"label": "baseline"}
        jobs = [job("3v3", team, team, seed, seconds=1) for seed in (948200002, 948200001)]
        with Bridge(2) as bridge:
            self.assertEqual(bridge.run([]), [])
            self.assertEqual(len(bridge.procs), 0)
            first = bridge.run(jobs[:1])[0]
            self.assertEqual(len(bridge.procs), 1)
            both = bridge.run(jobs)
            self.assertEqual([r["seed"] for r in both], [j["seed"] for j in jobs])
            self.assertEqual(first["metrics"], both[0]["metrics"])
            self.assertEqual(len(bridge.procs), 1 if os.environ.get("FM_COMPUTE_SLOT") else 2)
            self.assertEqual(bridge.games, 3)
            self.assertAlmostEqual(bridge.cpu_seconds, sum(r["ms"] for r in [first, *both]) / 1000)
            with self.assertRaisesRegex(RuntimeError, "job 0"):
                bridge.run([dict(jobs[0], seed=-1, env="11v11")])
        with self.assertRaisesRegex(RuntimeError, "closed"):
            bridge.run(jobs)

    def test_scheduler_caps_explicit_and_environment_workers(self):
        with patch.dict(os.environ, FM_COMPUTE_SLOT="1", RL_WORKERS="4"):
            self.assertEqual(Bridge().workers, 1)
            self.assertEqual(Bridge(8).workers, 1)
            with self.assertRaises(ValueError):
                Bridge(-1)
        with patch.dict(os.environ, FM_COMPUTE_SLOT="", RL_WORKERS="4"):
            self.assertEqual(Bridge().workers, 4)
            self.assertEqual(Bridge(8).workers, 8)

    def test_fitness_across_batches(self):
        class Fake:
            workers = 1

            def run(self, jobs):
                calls.append(len(jobs))
                return [{"score": [j["home"]["x"], j["away"]["x"]]} for j in jobs]

        calls = []
        args = ("3v3", [{"x": 3}, {"x": 4}], [{"x": 1}, {"x": 2}], list(range(11)))
        self.assertEqual(paired_fitness(Fake(), *args), [1.5, 2.5])
        jobs, index = paired_jobs(*args)
        audited, fixtures = indexed_jobs(*args, audit=True)
        self.assertEqual(fixtures[42:45], [(0, 1, 10, 0), (0, 1, 10, 1), (1, 0, 0, 0)])
        self.assertEqual(audited[43], job("3v3", {"x": 2}, {"x": 3}, 10, audit=True))
        self.assertEqual(calls, [32, 32, 24])
        self.assertEqual((len(jobs), index[-1]), (88, (1, 1)))
