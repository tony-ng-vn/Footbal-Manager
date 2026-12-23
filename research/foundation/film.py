"""Draw the actual joint positions in two views. No extrapolation of missing capture."""

from PIL import Image, ImageDraw, ImageFont
from functools import lru_cache
from math import cos, sin, hypot, floor
from pathlib import Path
import json, subprocess, sys

folder = Path("artifacts/foundation")
human = json.loads((folder / "human.json").read_text())
W, H = 1440, 900
S = 2
fps = 30
ink = "#122333"
mint = "#a8edc3"
dim = "#bed0d8"
white = "#f4f9fc"


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


@lru_cache(None)
def font(size, bold):
    return ImageFont.truetype(
        "/System/Library/Fonts/Supplemental/Arial" + (" Bold" if bold else "") + ".ttf",
        size,
    )


def label(draw, x, y, title, size=19, color=white, bold=False, anchor="lm"):
    draw.text((x, y), title, font=font(size, bold), fill=color, anchor=anchor)


def bounds(rows):
    xs, _, zs = zip(*(f["points"][0] for stream in rows for f in stream))
    return (
        (max(xs) + min(xs)) / 2,
        (max(zs) + min(zs)) / 2,
        max(xs) - min(xs),
        max(zs) - min(zs),
    )


def view(frame, names, w, h, wide, bbox):
    canvas = Image.new("RGB", (w * S, h * S), "#427a60")
    d = ImageDraw.Draw(canvas)
    if not frame:
        return canvas.resize((w, h))
    joints = dict(zip(names, frame["points"]))
    if wide:
        x, z, dx, dz = bbox
        a, p = 0.16, 0.60
        scale = min(
            (w - 28) / (max(9, dx + 0.2 * dz + 2.4)),
            (h - 20) / (0.6 * (dz + 0.16 * dx) + 2.6),
        )
    else:
        x, _, z = joints["Hips"]
        a, p = 0.38, 0.15
        scale = min(h / 2.35, w / 2.52)
    scale *= S
    c, s, cp, sp = cos(a), sin(a), cos(p), sin(p)

    def project(v):
        xx, yy, zz = v[0] - x, v[1] - 0.87, v[2] - z
        f = xx * s + zz * c
        return (
            int(w * S * 0.5 + scale * (xx * c - zz * s)),
            int(h * S * 0.51 + scale * (sp * f - cp * yy)),
            cp * f + sp * yy,
        )

    def line(v, l, col, th):
        d.line([project(v)[:2], project(l)[:2]], fill=col, width=th)

    step = 1 if wide else 0.5
    radius = 38 if wide else 19
    for j in range(-radius, radius + 1):
        u, v = (floor(x / step) + j) * step, (floor(z / step) + j) * step
        for pos, lo, hi in [
            (u, [u, 0, z - 60], [u, 0, z + 60]),
            (v, [x - 60, 0, v], [x + 60, 0, v]),
        ]:
            major = pos % 5 == 0
            line(lo, hi, "#85ae92" if major else "#56896c", 3 if major else 2)

    def shadow(v, r, tint):
        i, j, _ = project((v[0], 0, v[2]))
        rx, ry = r * scale, max(2, r * scale * sp)
        d.ellipse((i - rx, j - ry, i + rx, j + ry), fill=tint)

    shadow(joints["Hips"], 0.41, "#35694f")
    for side in ["Left", "Right"]:
        foot, toe = joints[side + "Foot"], joints[side + "ToeBase"]
        y = min(foot[1] - 0.09, toe[1] - 0.033)
        shadow(mix(foot, toe, 0.5), 0.19, "#305b49" if y < 0.06 else "#386c52")
        if y < 0.045:
            shadow(mix(foot, toe, 0.55), 0.136, "#1b4437")
    strokes = []

    def bone(u, v, r, t, color, layer=0):
        i, j, k = project(u)
        g, b, e = project(v)
        strokes.append(
            ((k + e) * 0.5 + layer, (i, j), (g, b), scale * r, scale * t, color)
        )

    skin = ("#744735", "#ab7052", "#c78a67")
    kit = ("#19577a", "#288dba", "#54b5d4")
    shorts = ("#18293a", "#223e58", "#315374")
    socks = ("#bbd1db", "#e4edf0", "#ffffff")
    boots = ("#09121d", "#162637", "#354659")
    hip = joints["Hips"]
    neck, head = joints["Neck"], joints["Head"]
    bone(neck, head, 0.061, 0.059, skin)
    bone(head, mix(neck, head, 1.73), 0.084, 0.102, skin)
    bone(mix(neck, head, 1.86), mix(neck, head, 2.13), 0.1, 0.08, boots, 0.025)
    bone(hip, joints["Spine1"], 0.145, 0.13, kit)
    bone(joints["Spine1"], joints["Spine2"], 0.13, 0.158, kit)
    bone(joints["Spine2"], mix(joints["Spine2"], neck, 0.48), 0.158, 0.142, kit)
    bone(joints["LeftUpLeg"], joints["RightUpLeg"], 0.088, 0.088, shorts, 0.02)
    for side in ["Left", "Right"]:
        arm, elbow, hand, thigh, knee, foot, toe = [
            joints[side + n]
            for n in ["Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot", "ToeBase"]
        ]
        bone(mix(joints["Spine2"], neck, 0.57), arm, 0.106, 0.071, kit)
        bone(arm, elbow, 0.068, 0.043, skin)
        bone(arm, mix(arm, elbow, 0.61), 0.079, 0.065, kit, 0.015)
        bone(elbow, hand, 0.048, 0.031, skin)
        bone(hand, mix(elbow, hand, 1.25), 0.035, 0.031, skin)
        bone(thigh, knee, 0.081, 0.056, skin)
        bone(thigh, mix(thigh, knee, 0.60), 0.093, 0.079, shorts, 0.03)
        bone(knee, foot, 0.053, 0.033, skin)
        bone(mix(knee, foot, 0.16), foot, 0.062, 0.038, socks, 0.02)
        bone(mix(knee, foot, 0.16), mix(knee, foot, 0.19), 0.063, 0.06, kit, 0.03)
        heel = (foot[0], foot[1] - 0.035, foot[2])
        tip = mix(heel, toe, 1.38)
        bone(foot, heel, 0.045, 0.048, boots, 0.03)
        bone(heel, tip, 0.05, 0.033, boots, 0.04)
    if (
        frame.get("ball")
        and None not in frame["ball"]
        and abs(frame["ball"][0] - x) < 60
    ):
        ball = frame["ball"]
        shadow(ball, 0.128, "#25513d")
        bone(ball, ball, 0.11, 0.11, socks)
        bone(ball, ball, 0.032, 0.032, boots, 0.015)
    for depth, start, end, r, t, colors in sorted(strokes):
        for f, bias, col in zip([1, 0.89, 0.53], [0, 0.06, 0.24], colors):
            i, j = start[0] - bias * r, start[1] - bias * r
            k, l = end[0] - bias * t, end[1] - bias * t
            m, n = r * f, t * f
            length = hypot(k - i, l - j) or 1
            nx, ny = (l - j) / length, (i - k) / length
            d.polygon(
                [
                    (i + nx * m, j + ny * m),
                    (k + nx * n, l + ny * n),
                    (k - nx * n, l - ny * n),
                    (i - nx * m, j - ny * m),
                ],
                fill=col,
            )
            for xx, yy, rr in [(i, j, m), (k, l, n)]:
                d.ellipse((xx - rr, yy - rr, xx + rr, yy + rr), fill=col)
    if not wide and "--overlay" in sys.argv:
        # Motor labels indicate authority, not visually inferred contact.
        for name, v in joints.items():
            px, py, _ = project(v)
            radius = 6
            color = "#fff4b7"
            if name in ["LeftFoot", "RightFoot"] and frame.get("plant") == (
                -1 if name == "LeftFoot" else 1
            ):
                color = "#f6ac4c"
                radius = 12
            d.ellipse(
                (px - radius, py - radius, px + radius, py + radius),
                fill=color,
                outline=ink,
                width=2,
            )
    return canvas.resize((w, h), Image.Resampling.BILINEAR)


def draw(row, index, t, slow):
    has = row.get("human")
    streams = [
        ("Prior motor", row["base"], row["names"]),
        ("Ground model", row["trial"], row["names"]),
    ]
    if has:
        streams.insert(0, ("CMU 11_01", human["frames"], human["names"]))
    w = W // len(streams)
    page = Image.new("RGB", (W, H), ink)
    d = ImageDraw.Draw(page)
    label(d, 24, 36, "%02d   %s" % (index + 1, row["title"]), 27, white, True)
    label(
        d,
        W - 24,
        36,
        ("%0.2f s    /    " % t) + ("0.25x" if slow else "1x"),
        21,
        mint,
        True,
        "rm",
    )
    shared = bounds([row["base"], row["trial"]])
    for i, (name, frames, names) in enumerate(streams):
        ref = name.startswith("CMU")
        delta = 379 / 120 - row["impact"] if ref else 0
        idx = round((t + delta) * (human["hz"] if ref else row["hz"]))
        f = frames[idx] if 0 <= idx < len(frames) else None
        x = i * w
        d.rectangle((x + 2, 69, x + w - 2, 114), fill="#22384a")
        label(d, x + 20, 91, name, 21, mint if ref else white, True)
        if f is None:
            label(d, x + w // 2, 380, "Outside source take", 19, dim, False, "mm")
            continue
        if ref:
            support = "No ball track"
        else:
            support = "Motor support   " + {-1: "L", 1: "R", 0: "Flight"}.get(
                f.get("plant"), "?"
            )
        label(d, x + w - 17, 91, support, 16, dim, False, "rm")
        bbox = bounds([frames]) if ref else shared
        page.paste(view(f, names, w - 4, 462, False, bbox), (x + 2, 115))
        page.paste(view(f, names, w - 4, 247, True, bbox), (x + 2, 581))
    label(
        d,
        22,
        852,
        "Joint reconstruction     /     Upper view follows pelvis     /     Lower view fixed     /     Grid spacing 0.5 m above and 1 m below",
        17,
        white,
    )
    label(
        d,
        22,
        879,
        (
            "CMU right toe speed peak aligned to experimental impact. Capture has no measured contact time."
            if has
            else "Spheres mark the simulated ball. Shadows indicate proximity to the surface, not measured force."
        ),
        16,
        dim,
    )
    return page


if __name__ == "__main__":
    if "--sample" in sys.argv:
        row = {
            "title": "Test",
            "human": True,
            "impact": 379 / 120,
            "hz": 120,
            "names": human["names"],
            "base": human["frames"],
            "trial": human["frames"],
        }
        draw(row, 0, 3.15, False).resize((864, 540)).save(folder / "film-preview.jpg")
        exit()
    rows = json.loads((folder / "duels.json").read_text())
    slow = "--slow" in sys.argv
    name = ("film-slow" if slow else "film-normal") + (
        "-overlay" if "--overlay" in sys.argv else ""
    )
    cmd = [
        "ffmpeg",
        "-nostdin",
        "-y",
        "-loglevel",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        f"{W}x{H}",
        "-r",
        str(fps),
        "-i",
        "-",
        "-vf",
        "setpts=4*PTS" if slow else "null",
        "-r",
        str(fps),
        "-threads",
        "2",
        "-preset",
        "veryfast",
        "-c:v",
        "libx264",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        str(folder / (name + ".mp4")),
    ]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as video:
        for j, row in enumerate(rows):
            print(j, row["title"], flush=True)
            fromTime = 0
            toTime = min(len(row["base"]), len(row["trial"])) / row["hz"]
            if row.get("human"):
                delta = 379 / 120 - row["impact"]
                fromTime = min(0, -delta)
                toTime = max(toTime, len(human["frames"]) / human["hz"] - delta)
            for k in range(round(fromTime * fps), round(toTime * fps)):
                image = draw(row, j, k / fps, slow)
                video.stdin.write(image.tobytes())
        video.stdin.close()
        assert video.wait() == 0
