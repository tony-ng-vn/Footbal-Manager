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

    def test_history_reports_render_offline_and_reject_non_html_output(self):
        for name in ("ordinary-passes", "opponent-history", "uncertain-habits"):
            with self.subTest(name=name), TemporaryDirectory() as folder:
                study = Path(__file__).resolve().parent / name
                command = [sys.executable, "-B", study / "visual.py"]
                result = subprocess.run(command, cwd=folder, capture_output=True, text=True, check=True)
                page = Path(folder) / "artifacts" / "stopping" / name / "report.html"
                self.assertEqual(result.stdout.strip(), str(page.relative_to(folder)))
                self.assertIn("</html>", page.read_text())
                invalid = subprocess.run([*command, "--out", "data.json"], cwd=folder, capture_output=True)
                self.assertEqual(invalid.returncode, 2)
                self.assertFalse((Path(folder) / "data.json").exists())
