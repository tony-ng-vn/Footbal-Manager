"""Optional DFL tracking check. For attribution, license and sampling see field.md."""
from datetime import datetime, timedelta
from hashlib import sha256
from math import dist, isfinite
import re
from statistics import mean
from urllib.request import Request, urlopen
from xml.etree.ElementTree import fromstring


# DFL positions, https://doi.org/10.6084/m9.figshare.28196177.v1 (CC BY 4.0).
# Match, Figshare file ID and total bytes. Only fetch tiny fixed ranges.
FILES = [
    ("J03WMX", 51643514, 418524833), ("J03WN1", 51643517, 391722803),
    ("J03WOH", 51643520, 348945715), ("J03WOY", 51643523, 362567859),
    ("J03WPY", 51643526, 371688499), ("J03WQQ", 51643529, 356219423),
    ("J03WR9", 51643532, 372934140),
]
SIZE = 65536


def sample(file_id, size, quarter):
    start = quarter * size // 4
    span = f"{start}-{start + SIZE - 1}"
    url = f"https://api.figshare.com/v2/file/download/{file_id}"
    req = Request(url, headers={"Range": f"bytes={span}", "Accept-Encoding": "identity"})
    with urlopen(req, timeout=15) as response:
        if response.status != 206 or response.headers.get("Content-Range") != f"bytes {span}/{size}":
            raise ValueError(f"Server did not honor the range for {file_id}, quarter {quarter}")
        data = response.read(SIZE)
        if len(data) != SIZE:
            raise ValueError("Incomplete range")
        return data


def windows(data):
    for track in re.split(rb"</?FrameSet\b[^>]*>", data):
        block = []
        previous = None
        for tag in re.findall(rb"<Frame\s[^<>]*/>", track):
            a = fromstring(tag).attrib
            if a.keys() & {"Z", "BallStatus", "BallPossession"}:
                previous, block = None, []
                continue
            n = int(a["N"])
            t = datetime.fromisoformat(a["T"].replace("Z", "+00:00"))
            if previous != (n, t):
                block = []
            previous = (n + 1, t + timedelta(milliseconds=40))
            point = float(a["X"]), float(a["Y"])
            if not all(map(isfinite, point)):
                raise ValueError("Non-finite position")
            block.append(point)
            if len(block) == 18:
                yield block
                block = []


def errors(points):
    now = points[5]
    def project(lag):
        return tuple(x + (x - y) * 12 / lag for x, y in zip(now, points[5 - lag]))
    forecasts = now, project(1), project(5)
    return (*[dist(p, points[17]) for p in forecasts], dist(now, points[0]) / .2)


def summarize(rows):
    return [mean(col) for col in list(zip(*rows))[:3]]


def main():
    digest = sha256()
    matches, total = [], []
    print("Match    windows by range   hold   40ms  200ms   (metres)")
    for match, file_id, size in FILES:
        rows, counts = [], []
        for q in (1, 2, 3):
            data = sample(file_id, size, q)
            digest.update(data)
            part = list(map(errors, windows(data)))
            rows.extend(part)
            counts.append(len(part))
        if not rows:
            raise ValueError(f"No usable windows for {match}")
        matches.append(summarize(rows))
        total.extend(rows)
        print(match, str(counts).ljust(17), *[f"{m:.3f}" for m in matches[-1]], flush=True)
    print("Equal matches", *[f"{m:.4f}" for m in summarize(matches)])
    print("Worse than holding", sum(r[2] > r[0] for r in total), "of", len(total))
    for fast in (False, True):
        subset = [row for row in total if (row[3] >= 2) == fast]
        print(">=2 m/s" if fast else "<2 m/s", len(subset), *[f"{m:.4f}" for m in summarize(subset)])
    print("SHA256", digest.hexdigest())


if __name__ == "__main__":
    main()
