"""Reserve the one CPU slot while T3 previews the local HTML. No browser launch."""
import base64, os, sys, tty
from pathlib import Path
tty.setraw(sys.stdin.fileno())
print("SLOT-HELD",flush=True)
data=bytearray()
while len(data)<=2400000:
    b=os.read(sys.stdin.fileno(),65536)
    if not b:
        raise SystemExit(1)
    data.extend(b)
    if data[-1]==10:
        break
if data.strip():
    image=base64.b64decode(data.strip(), validate=True)
    assert image.startswith(b'\x89PNG\r\n\x1a\n')
    name=sys.argv[1]
    assert name.isalnum()
    path=Path(os.environ["G"])/"checks"/(name+".png")
    with path.open("xb") as f:
        f.write(image)
    print("Preview saved", len(image),"bytes",flush=True)
print("SLOT-RELEASED", flush=True)
