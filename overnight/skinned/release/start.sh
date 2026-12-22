set -eu
python3 -B "$P/processes.py"
bash "$S/coordination.sh"
(cd "$S"; shasum -a 256 -c --quiet SHA256SUMS)
(cd "$O"; shasum -a 256 -c --quiet SHA256SUMS)
shasum -a 256 -c --quiet "$S/freeze.sha256"
cmp "$F/traces.json.gz" "$S/inputs/traces.json.gz"
cmp public/motion/actions.bin "$S/inputs/actions.bin"
shasum -a 256 "$S/stance.patch" "$S/Support study.html" "$S/inputs/traces.json.gz" "$L/hardware.mjs"
python3 -B - <<'PY'
import pathlib,os,json,hashlib
s=pathlib.Path(os.environ['S'])
info=json.loads((s/'patch-audit.json').read_text())
for p,h in info['fileDigests'].items():
 assert hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()==h,p
print(len(info['fileDigests']),'frozen source paths matched')
for file in [s.parent/'feedback.json',s/'feedback.json']:
 rows=json.loads(file.read_text())
 print(file.parent.name,len(rows),'records')
 for row in rows[-2:]:print(str(row.get('decision'))[:180])
PY
node --version
command -v ffmpeg
command -v ffprobe
