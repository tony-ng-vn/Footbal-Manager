"""Run with python -m unittest discover -s research/rl/experiments/09-shot-placement."""
import tempfile
import unittest
from argparse import Namespace
from pathlib import Path
from unittest.mock import Mock, patch

import lab


class Trials(unittest.TestCase):
    def test_workers_close_when_startup_rejects_the_budget(self):
        with patch("finishing.Worker") as worker:
            worker.return_value.call.return_value = {"budget": -1}
            with self.assertRaisesRegex(RuntimeError, "leg budget"):
                lab.Pool("test", 1)
            worker.return_value.close.assert_called_once()

    def test_summary_failure_leaves_reusable_trials(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(lab, "Pool") as pool:
            path = Path(folder) / "trials.gz"
            args = Namespace(split="train", count=2, offset=42, arms="placed", legs="legal",
                             conditions="familiar", label="test", list=0, out=str(Path(folder) / "out.json"),
                             save_trials=path, from_trials=None)
            worker = pool.return_value.__enter__.return_value
            worker.disc = 0.4
            seeds = lab.seven.seeds(lab.SEEDS, args.split, args.count, args.offset)
            worker.run.return_value = [[dict(seed=s, direct=0, through=0, lofted=0, bursts=0) for s in seeds]]
            with patch.object(lab, "describe", side_effect=RuntimeError("summary failed")):
                with self.assertRaisesRegex(RuntimeError, "summary failed"):
                    lab.evaluate(args)
            self.assertFalse(Path(args.out).exists())
            with self.assertRaises(FileExistsError):
                lab.evaluate(args)
            args.save_trials, args.from_trials = None, path
            args.conditions = "keeper-on-line"
            with self.assertRaisesRegex(ValueError, "do not match"):
                lab.evaluate(args)
            args.conditions = "familiar"
            with patch.object(lab, "describe", return_value=dict(directGoals=0, throughKeeper=0,
                              loftedPastKeeper=0, goals=0, shots=0)):
                lab.evaluate(args)
            self.assertTrue(Path(args.out).exists())
            worker.run.assert_called_once()

    def test_rejects_incomplete_or_reordered_trials(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "raw.gz"
            lab.save_trials(path, {}, "source", [[{"seed": 1}, {"seed": 2}]])
            with self.assertRaisesRegex(ValueError, "seed order"):
                lab.read_trials(path, {}, [([2, 1],)])
            with self.assertRaises(ValueError):
                lab.read_trials(path, {}, [([1, 2],), ([1, 2],)])
            path.write_bytes(path.read_bytes()[:-5])
            with self.assertRaises(EOFError):
                lab.read_trials(path, {}, [([1, 2],)])

    def test_paired_scores_share_one_request_and_reject_different_seeds(self):
        rows = [dict(seed=1, direct=1, goal=1, clean=0, clear=1), dict(seed=2, direct=0, goal=1, clean=0, clear=0)]
        score = dict(n=2, mean=0, ci95=[0, 0], boot95=[0, 0], gained=0, equal=2, lost=0, signP=1, verdict="null")
        pool = Mock(spec=lab.Pool)
        pool.call.return_value = [score] * 4
        result = lab.paired(pool, rows, rows)
        pool.call.assert_called_once_with("summarizeColumns", columns=[[0, 0]] * 4)
        self.assertEqual(result["goals"]["a"], 2)
        self.assertEqual(result["directWithoutBursts"]["metric"], "clean")
        with self.assertRaises(ValueError):
            lab.paired(pool, rows, rows[::-1])
