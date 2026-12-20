"""The charts and their scale must work from archived results without the simulator."""
import json
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory


class OpeningReportTest(unittest.TestCase):
    def test_offline_report_includes_each_pair_and_its_scale(self):
        for name, reference in (("lead-in", "position"), ("finer-starts", "masked")):
            with self.subTest(name=name), TemporaryDirectory() as folder:
                here = Path(__file__).resolve().parent / name
                data = json.loads((here / "results/summary.json").read_bytes())
                page = Path(folder) / "report.html"
                subprocess.run([sys.executable, "-B", here / "visual.py", "--out", page], cwd=folder,
                               stdout=subprocess.DEVNULL, check=True)
                html = page.read_text()
                self.assertIn(data["decision"], html)
                self.assertIn("All groups share a scale", html)
                self.assertEqual(html.count('class="split"'), len(data["groups"]))
                for group in data["groups"].values():
                    change = group["versus"][reference]["delta"]
                    self.assertIn(f"{100 * change:+.3f} pp", html)
