"""Lean checks for the trainers. Run from the repository root:
  research/intelligence/.venv/bin/python -m unittest research/rl/train/test_train.py
"""
import json
import math
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
import torch

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bridge import REPO, REGISTRY, mlp_from_vector, mlp_size, seeds  # noqa: E402
from report import HELD_OUT, metric_verdict, saved_panel  # noqa: E402
from es import evolve  # noqa: E402
from ppo import PPO, Batch, from_json, mlp, to_json  # noqa: E402


class Trainers(unittest.TestCase):
    def test_es_and_cem_climb_and_resume(self):
        target = np.array([1.5, -2., .5])
        fitness = lambda xs, g: [-float(((x - target) ** 2).sum()) for x in xs]  # noqa: E731
        for method in ("es", "cem"):
            with tempfile.TemporaryDirectory() as out:
                first = evolve(fitness, np.zeros(3), out=out, generations=15, sigma=.3, population=12, method=method, log=lambda *_: None)
                again = evolve(fitness, np.zeros(3), out=out, generations=40, sigma=.3, population=12, method=method, log=lambda *_: None)
                self.assertEqual(first["generation"], 15)
                self.assertEqual(len(again["history"]), 40)
                self.assertLess(float(((again["x"] - target) ** 2).sum()), .15, method)
                self.assertEqual(again["history"][0]["x"], [0., 0., 0.])

    def test_weights_round_trip_and_match_typescript(self):
        torch.manual_seed(3)
        net = mlp([5, 7, 3])
        spec = to_json(net)
        self.assertEqual(to_json(from_json(spec)), spec)
        self.assertEqual(mlp_size([5, 7, 3]), sum(p.numel() for p in net.parameters()))
        flat = np.concatenate([np.concatenate([np.array(layer["w"]).ravel(), np.array(layer["b"])]) for layer in spec["layers"]])
        self.assertEqual(mlp_from_vector(flat, [5, 7, 3]), spec)
        obs, std, act = [.3, -1.2, .7, 0., 2.], [.5, 1.5, .2], [.1, -.4, .9]
        # The same forward pass and Gaussian log-probability in TypeScript.
        script = ("import { forward, gaussian } from './research/rl/core/mlp.ts';"
                  f"const mean = forward({json.dumps(spec)}, {obs});"
                  f"const rng = {{ next: () => 0, fork: () => rng, normal: () => z.shift() }};"
                  f"const z = mean.map((m, i) => ({act}[i] - m) / {std}[i]);"
                  f"console.log(JSON.stringify({{ mean, ...gaussian(mean, {std}, rng, true) }}))")
        out = json.loads(subprocess.run(["node", "--no-warnings", "--input-type=module", "-e", script], cwd=REPO, check=True,
                                        capture_output=True, text=True).stdout)
        mean = net(torch.tensor([obs]))
        learner = PPO(net, mlp([5, 4, 1]))
        logp, _ = learner.log_prob(torch.tensor([obs]), torch.tensor([act]), std)
        np.testing.assert_allclose(out["mean"], mean[0].tolist(), atol=1e-5)
        np.testing.assert_allclose(out["act"], act, atol=1e-9)
        self.assertAlmostEqual(out["logp"], logp.detach().item(), places=4)

    def test_advantages_stop_at_episode_ends_and_discount_by_time(self):
        critic = mlp([1, 1])
        with torch.no_grad():
            critic[0].weight.zero_()
            critic[0].bias.zero_()
        learner = PPO(mlp([1, 2]), critic, head="categorical", gamma=.5, lam=1., hz=20)
        batch = Batch(obs=torch.zeros(4, 1), act=torch.zeros(4, 1), logp=torch.full((4,), math.log(.5)),
                      rew=torch.tensor([0., 1., 0., 2.]), done=torch.tensor([0., 1., 0., 0.]),
                      tick=torch.tensor([0., 20., 40., 50.]), episode=torch.tensor([0, 0, 0, 1]))
        adv, returns = learner.advantages(batch)
        # One second between the first two steps halves the reward. `done` and a new episode stop the sum.
        np.testing.assert_allclose(adv.tolist(), [.5, 1., 0., 2.], atol=1e-6)
        np.testing.assert_allclose(returns.tolist(), adv.tolist(), atol=1e-6)
        stats = learner.update(batch)
        self.assertLess(stats["logp_error"], 1e-6)

    def test_irregular_decisions_and_masked_entropy(self):
        learner = PPO(mlp([1, 3]), mlp([1, 1]), head="categorical", gamma=.81, lam=.75, hz=20)
        with torch.no_grad():
            learner.critic[0].weight.zero_()
            learner.critic[0].bias.fill_(.5)
        batch = Batch(obs=torch.ones(5, 1), act=torch.zeros(5, 1), logp=torch.zeros(5),
                      rew=torch.tensor([1., 0., 2., 3., 4.]), done=torch.tensor([0., 0., 1., 0., 0.]),
                      tick=torch.tensor([0., 10., 30., 40., 0.]), episode=torch.tensor([0, 0, 0, 0, 1]),
                      mask=torch.tensor([[1., 0., 1.]] * 5))
        adv, _ = learner.advantages(batch)
        second = .81 * .5 - .5 + .81 * .75 * 1.5
        torch.testing.assert_close(adv, torch.tensor([.95 + .9 * .75 * second, second, 1.5, 2.5, 3.5]))
        a, entropy = learner.log_prob(batch.obs, batch.act, mask=batch.mask)
        b, skipped = learner.log_prob(batch.obs, batch.act, mask=batch.mask, need_entropy=False)
        self.assertTrue(torch.equal(a, b))
        self.assertIsNone(skipped)
        self.assertTrue(torch.isfinite(entropy).all())

    def test_fixture_audit_accepts_subsets_and_refuses_wrong_or_incomplete_panels(self):
        candidate, baseline = {"label": "a"}, {"label": "b"}
        games = [dict(panel=o, seed=seed, side=side, arm=arm, score=[arm, side], flags=[{}, {"outside": 1.5081}])
                 for o in range(len(HELD_OUT)) for seed in (9, 1) for side in (0, 1) for arm in (0, 1)]
        games.append(dict(panel=-1, seed=9, side=1, arm=0))
        report = dict(env="3v3", seconds=60, seeds=dict(ordered=[9, 1], count=2),
                      fixtures=dict(candidate=candidate, baseline=baseline, opponents=HELD_OUT, games=games))
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory, "panel.json")
            path.write_text(json.dumps(report))
            saved = saved_panel(path, candidate, baseline, [1])
            self.assertEqual(saved[2, 1, 1, 0]["flags"][1]["outside"], 1.5081)
            self.assertEqual(saved[2, 1, 0, 1]["score"], [1, 0])
            with self.assertRaises(ValueError):
                saved_panel(path, dict(candidate, profile={}), baseline, [1])
            with self.assertRaises(ValueError):
                saved_panel(path, candidate, baseline, [2])
            for replacement in (games[:-2], games + [games[0]]):
                report["fixtures"]["games"] = replacement
                path.write_text(json.dumps(report))
                with self.assertRaises(ValueError):
                    saved_panel(path, candidate, baseline, [1])

    def test_verdict_precedes_rounding_and_is_specific_to_the_measure(self):
        raw = dict(ci95=[.00001, .12], boot95=[.00001, .11])
        saved = dict(pooled=dict(gd=raw, direct=dict(ci95=[-.2, -.01], boot95=[-.1, -.03])))
        self.assertEqual(metric_verdict(saved, "gd"), "win")
        self.assertEqual(metric_verdict(saved, "direct"), "loss")
        rounded = dict(gd=dict(ci95=[0, .12], boot95=[0, .11]))
        self.assertEqual(metric_verdict(dict(pooled=rounded, verdict="win"), "gd"), "win")
        self.assertEqual(metric_verdict(dict(metricVerdicts={"direct": "loss"}, verdict="win"), "direct"), "loss")

    def test_seed_table_matches_typescript(self):
        script = """import { range } from './research/rl/core/seeds.ts'
          import registry from './research/rl/core/seeds.json' with { type: 'json' }
          console.log(JSON.stringify(Object.keys(registry.bases).flatMap(e =>
            Object.keys(registry.splits).map(s => range(e, s)))))"""
        out = subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=REPO)
        edges = []
        for name in REGISTRY["bases"]:
            for split, (lo, hi) in REGISTRY["splits"].items():
                edges.append(seeds(name, split, 1) + seeds(name, split, 1, hi - lo))
                with self.assertRaises(ValueError):
                    seeds(name, split, 2, hi - lo)
        self.assertEqual(json.loads(out), edges)
        used = []
        for study in REGISTRY["reservations"].values():
            for split, ranges in study.items():
                if split == "parent":
                    continue
                start = seeds(study["parent"], split, 1)[0]
                for first, last in ranges:
                    self.assertLessEqual(first, last)
                    self.assertEqual(seeds(study["parent"], split, 1, last - start), [last])
                    self.assertGreaterEqual(first, start)
                    self.assertFalse(any(first <= b and a <= last for a, b in used))
                    used.append((first, last))


if __name__ == "__main__":
    unittest.main()
