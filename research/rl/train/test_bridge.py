import json
import os
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bridge import REPO, Bridge, indexed_jobs, job, paired_fitness, paired_jobs


class BridgeTests(unittest.TestCase):
    def test_arena_approvals_are_independent_and_never_admit_11v11_modules(self):
        team = {"label": "a", "plan": "possession"}
        plan = job("11v11", team, team, 100000000, seconds=900)
        small = dict(plan, env="3v3")
        private = dict(plan, away=dict(team, modules=[{"module": "private.ts"}]))
        with (TemporaryDirectory() as folder, patch.dict(os.environ, FM_RL_CACHE_DIR=folder), Bridge(1) as bridge,
              patch.object(bridge, "_evaluate") as verified,
              patch.object(bridge, "_fresh", side_effect=lambda jobs: [{"ms": 1} for _ in jobs]) as fresh):
            bridge.run([plan], cache_module=lambda _: True)
            bridge.run([small], cache_plan=lambda _: True)
            bridge.run([plan, private], cache_plan=lambda _: True)
            self.assertEqual(fresh.call_count, 3)
            fresh.assert_called_with([plan, private])
            verified.assert_not_called()

    def test_verified_batch_reuses_only_identical_evaluations(self):
        with TemporaryDirectory(dir=REPO) as folder, patch.dict(os.environ, FM_RL_CACHE_DIR=folder):
            policy = Path(folder) / "policy.ts"
            policy.write_text("export const create = () => ({})")
            module = {"hook": "value", "module": str(policy.relative_to(REPO)), "params": {"w": [1]}}
            home, away = {"label": "a", "modules": [module]}, {"label": "b"}
            first = job("3v3", home, away, 948200002, seconds=1)
            reverse = dict(first, home=away, away=home)

            def approved(m):
                return m["module"] == module["module"]

            with Bridge(1) as bridge:
                a, b, duplicate = bridge.run([first, reverse, first], cache_module=approved)
                self.assertGreater(min(a["ms"], b["ms"]), 0)
                self.assertEqual(duplicate, dict(a, ms=0))
                self.assertEqual(bridge.games, 3)
                self.assertAlmostEqual(bridge.cpu_seconds, (a["ms"] + b["ms"]) / 1000)
                fresh = bridge.run([first, reverse])
                self.assertTrue(all(r["ms"] > 0 for r in fresh))
                self.assertEqual([dict(r, ms=0) for r in fresh], [duplicate, dict(b, ms=0)])
            with Bridge(1) as bridge:
                hits = bridge.run([reverse, first], cache_module=approved)
                self.assertEqual(hits, [dict(b, ms=0), dict(a, ms=0)])
                self.assertEqual(bridge.cpu_seconds, 0)
                self.assertEqual(bridge.procs, [])
                evaluator = bridge._evaluator
                self.assertIsNotNone(evaluator)
                self.assertEqual(bridge.run([first] * 257, cache_module=approved), [duplicate] * 257)
                self.assertIs(bridge._evaluator, evaluator)
                self.assertEqual(bridge.games, 259)
                module["params"]["w"][0] += 1
                self.assertGreater(bridge.run([first], cache_module=approved)[0]["ms"], 0)
                module["params"]["w"][0] -= 1
                changes = [dict(first, seed=948200001), dict(first, seconds=2)]
                self.assertTrue(all(r["ms"] > 0 for r in bridge.run(changes, cache_module=approved)))
                policy.write_text("export const create = () => ({}) // edited")
                self.assertGreater(bridge.run([first], cache_module=approved)[0]["ms"], 0)
                self.assertGreater(bridge.run([first], cache_module=lambda m: False)[0]["ms"], 0)
                extra = dict(first, explore=True, noise=2, events=True)
                results = bridge.run([first, extra, extra], cache_module=approved)
                self.assertTrue(all(r["ms"] > 0 for r in results))
                self.assertIn("events", results[1])

    def test_damaged_or_misfiled_results_are_recomputed(self):
        team = {"label": "baseline"}
        jobs = [job("3v3", team, team, seed, seconds=1) for seed in (948200002, 948200001)]
        with TemporaryDirectory() as folder, patch.dict(os.environ, FM_RL_CACHE_DIR=folder), Bridge(1) as bridge:
            def evaluate():
                return bridge.run(jobs, cache_module=lambda m: False)

            original = evaluate()
            a, b = Path(folder).rglob("*.json")
            b.write_bytes(a.read_bytes())
            entry = json.loads(a.read_text())
            entry["result"]["score"][0] += 1
            a.write_text(json.dumps(entry))
            repaired = evaluate()
            self.assertTrue(all(r["ms"] > 0 for r in repaired))
            expected = [dict(r, ms=0) for r in original]
            self.assertEqual([dict(r, ms=0) for r in repaired], expected)
            self.assertEqual(evaluate(), expected)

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
