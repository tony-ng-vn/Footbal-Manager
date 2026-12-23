"""Inspect fixed external examples, independent of gameplay. Run from checkout root."""
from hashlib import sha256
from pathlib import Path
from urllib.request import Request, urlopen
import json
import numpy as np

folder = Path("artifacts/foundation")
folder.mkdir(parents=True, exist_ok=True)


def asset(file, url, digest, length):
    path = folder / ("human-" + file)
    if not path.exists():
        with urlopen(Request(url, headers={"Range": f"bytes=0-{length-1}"}), timeout=20) as response:
            data = response.read(length)
        assert sha256(data).hexdigest() == digest
        path.write_bytes(data)
    assert sha256(path.read_bytes()).hexdigest() == digest
    return path


kimodo = asset("kimodo.npz",
    "https://raw.githubusercontent.com/nv-tlabs/kimodo/e1c219c99b4b94ba48be1fb6a1cbc64ecee4c954/kimodo/assets/demo/examples/kimodo-soma-rp/05_root_path/motion.npz",
    "f5878d7958c62f19163d5fc95b4111e8b4180590291bfb1ad5f2fa9ece0930e6", 433998)
pae = asset("pae.bin",
    "https://media.githubusercontent.com/media/sebastianstarke/AI4Animation/98aff6c87d73e4af0cbf50df2586f58532475662/AI4Animation/SIGGRAPH_2022/PyTorch/PAE/Dataset/Data.bin",
    "63d8add21b07447b78b4228ba886fbcf989536ff7b56b54c054eb9da8eda713b", 37440)
k = np.load(kimodo, allow_pickle=False)
points, contact = k["posed_joints"], k["foot_contacts"]
assert points.shape == (300, 30, 3) and contact.shape == (300, 4)
assert np.isfinite(points).all()
print("Kimodo hip XZ travel, height range (m)",
      np.linalg.norm(np.diff(points[:, 0, ::2], axis=0), axis=-1).sum(), np.ptp(points[:, 0, 1]))
feet = points[:, [24, 25, 28, 29], ::2]
speed = np.linalg.norm(np.diff(feet, axis=0), axis=-1)*30
for state in [True, False]:
    mask = (contact[1:] == state) & (contact[:-1] == state)
    print("Contact", state, mask.sum(), "horizontal m/s p50/95", np.percentile(speed[mask], [50, 95]))
# Only the landmarks corresponding to the local jointNames order. No bind rotation conversion.
index = [0, 1, 2, 3, 4, 6, 10, 11, 12, 13, 22, 23, 24, 25, 16, 17, 18, 19, 26, 27, 28, 29]
np.save(folder / "human-kimodo-landmarks.npy", points[:, index])
x = np.fromfile(pae, dtype="<f4").reshape(120, 26, 3)
assert np.isfinite(x).all()
print("DeepPhase first 120 rows", x.shape, "RMS", np.sqrt(np.mean(x*x)), "active channels",
      (x.std(axis=0) > 1e-6).sum())
video = folder / "human-video.txt"
if video.exists():
    for joint in ["root", "left_foot_joint", "right_foot_joint", "left_hand_joint", "right_hand_joint"]:
        rows = [l.split() for l in video.read_text().splitlines() if l.split()[2] == joint]
        print(joint, len(rows), sum(float(row[5])>=0.5 for row in rows))

ref = json.loads((folder / "human.json").read_text())
names = ref["names"]
p = np.array([f["points"] for f in ref["frames"]])
def joint(name):
    return p[:,names.index(name)]
def angle(name):
    d = joint("Left"+name) - joint("Right"+name)
    return np.unwrap(np.arctan2(d[:,2],d[:,0]))
twist = np.degrees(np.angle(np.exp(1j*(angle("Arm")-angle("UpLeg")))))
for a,b in [(240,336),(336,379),(379,420),(420,540)]:
    print(a,b,"hip vertical range m", np.ptp(p[a:b,0,1]),"horizontal speed m/s",
          np.linalg.norm(np.diff(p[a:b,0,::2],axis=0),axis=-1).mean()*120,
          "peak absolute shoulder to hip yaw degrees",np.max(np.abs(twist[a:b])),
          "peak hand separation m",np.linalg.norm((joint("LeftHand")-joint("RightHand"))[a:b],axis=-1).max())
