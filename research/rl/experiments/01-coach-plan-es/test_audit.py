"""Exercise the saved-event CLI without playing any matches."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class SavedShots(unittest.TestCase):
    def test_away_events_and_missing_evidence(self):
        games = [{"seed": 42, "side": side, "arm": arm, "shots": [0, 0], "score": [0, 0], "shotEvents": []}
                 for side in (0, 1) for arm in ("baseline", "candidate")]
        scorer = games[-1]
        scorer.update(shots=[1, 0], score=[1, 0], shotEvents=[
            {"time": 3, "team": 1, "player": "away-7", "kind": "strike", "action": "shoot", "position": {"x": -40, "y": 0}},
            {"time": 4, "team": 1, "kind": "goal"},
        ])
        panel = {"opponent": "example", "games": games, "lostSeeds": []}
        report = {"env": "11v11", "seconds": 900, "seeds": {"first": 42, "last": 42, "count": 1},
                  "registered": {"panels": [panel]}, "panels": [{"opponent": "example",
                      "baseline": {"shots": 0, "shotsAgainst": 0, "goals": 0},
                      "candidate": {"shots": 1, "shotsAgainst": 0, "goals": 1}}]}
        with tempfile.TemporaryDirectory() as folder:
            source, out = Path(folder) / "input.json", Path(folder) / "audit.json"

            def audit():
                source.write_text(json.dumps(report))
                return subprocess.run([sys.executable, Path(__file__).with_name("audit.py"),
                                       "--from-evaluation", source, "--out", out], capture_output=True, text=True)

            result = audit()
            self.assertEqual(result.returncode, 0, result.stderr)
            saved = json.loads(out.read_text())["panels"][0]
            self.assertEqual(saved["evolved"]["medianRange"], 12.5)
            self.assertEqual(saved["evolved"]["shooters"], {"7": 1})
            self.assertEqual(saved["openings"][0]["evolved"]["away"], ["3.0 for shot away-7", "4.0 for GOAL"])
            out.unlink()
            scorer["shotEvents"].pop()
            self.assertIn("disagree", audit().stderr)
            del scorer["shotEvents"]
            self.assertIn("without --with-shots", audit().stderr)
            games.pop()
            self.assertIn("Missing panel games", audit().stderr)
            self.assertFalse(out.exists())
