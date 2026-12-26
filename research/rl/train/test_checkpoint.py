"""Restart the trainers at the boundaries between state, export and log writes."""
import json
import sys
import tempfile
import unittest
from argparse import Namespace
from pathlib import Path
from unittest.mock import patch

import torch

sys.path.insert(0, str(Path(__file__).resolve().parent))
from checkpoint import Checkpoint  # noqa: E402
from ppo import PPO, mlp  # noqa: E402


def trainer():
    return PPO(mlp([2, 2]), mlp([2, 1]), seed=3)


class Checkpoints(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.args = Namespace(seed_offset=10, iterations=3, std=.4, std_end=None)

    def export(self, i, settings):
        return self.root / f"{i}.json", json.dumps(settings)

    def test_resume_after_each_interrupted_replace(self):
        replace = Path.replace
        for target in ("state.pt", "2.json", "training.jsonl"):
            with self.subTest(target=target), tempfile.TemporaryDirectory() as folder:
                self.root = Path(folder)
                run = Checkpoint(trainer(), self.root, self.args, self.export)
                run.commit(dict(iteration=1))

                def interrupted(path, dest):
                    if dest.name == target:
                        raise OSError("interrupted")
                    return replace(path, dest)

                with patch.object(Path, "replace", interrupted), self.assertRaisesRegex(OSError, "interrupted"):
                    run.commit(dict(iteration=2))
                restored = Checkpoint(trainer(), self.root, self.args, self.export)
                expected = 1 if target == "state.pt" else 2
                self.assertEqual(restored.iteration, expected)
                self.assertEqual((self.root / "2.json").exists(), expected == 2)
                restored.commit(dict(iteration=expected+1))
                rows = [json.loads(line)["iteration"] for line in restored.log.read_text().splitlines()]
                self.assertEqual(rows, list(range(1, expected+2)))

    def test_legacy_net_restores_adam_and_shuffle_and_rejects_new_schedule(self):
        learner = trainer()
        self.args.std_end = .1
        run = Checkpoint(learner, self.root, self.args, self.export, net=learner.actor)
        x = torch.ones(2, 2)
        (learner.actor(x).sum() + learner.critic(x).sum()).backward()
        learner.opt.step()
        torch.randperm(10, generator=learner.generator)
        run.commit(dict(iteration=1), games=8, cpu=1.7)
        state = torch.load(run.file, weights_only=True)
        del state["args"], state["history"]
        torch.save(state, run.file)

        resumed = trainer()
        other = Checkpoint(resumed, self.root, self.args, self.export, net=resumed.actor)
        self.assertEqual((other.iteration, other.games, other.cpu), (1, 8, 1.7))
        torch.testing.assert_close(resumed.opt.state_dict(), learner.opt.state_dict())
        torch.testing.assert_close(resumed.actor(x), learner.actor(x))
        torch.testing.assert_close(resumed.critic(x), learner.critic(x))
        self.assertTrue(torch.equal(resumed.generator.get_state(), learner.generator.get_state()))
        for key in ("iterations", "seed_offset"):
            edited = Namespace(**{**vars(self.args), key: 20})
            with self.assertRaisesRegex(ValueError, key):
                Checkpoint(resumed, self.root, edited, self.export, net=resumed.actor)

    def test_extension_preserves_last_export_and_conflicting_logs(self):
        run = Checkpoint(trainer(), self.root, self.args, self.export)
        run.commit(dict(iteration=1))
        self.args.iterations += 1
        Checkpoint(trainer(), self.root, self.args, self.export)
        self.assertEqual(json.loads((self.root / "1.json").read_text())["iterations"], 3)
        run.log.write_text(json.dumps(dict(iteration=1, games=99)))
        with self.assertRaisesRegex(ValueError, "Conflicting"):
            Checkpoint(trainer(), self.root, self.args, self.export)
        self.assertEqual(json.loads(run.log.read_text())["games"], 99)
