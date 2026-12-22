"""Report matching pids only, never other users' browser arguments."""
import subprocess,re
rows=subprocess.check_output(['/bin/ps','-axo','pid=,args='],text=True).splitlines()
matches=[]
for row in rows:
    if not re.search(r'^\s*\d+\s+(?:/Applications/Google Chrome.app/Contents/MacOS/Google Chrome(?:\s|$)|(?:/\S*/)?(?:ffmpeg|Chromium|node|chrome-headless-shell)(?:\s|$))',row): continue
    pid=row.split()[0]
    if '--headless' in row or 'h264_videotoolbox' in row or re.search(r'/(?:live|release|skinned|duel|watch)/(?:capture|smoke)\.mjs',row):
        matches.append(pid)
    if 'Chrome.app/Contents/MacOS/Google Chrome' in row: print('Chrome main',pid,'headless','--headless' in row)
print('Active temporary capture pids',matches)
if matches: raise SystemExit('Existing temporary capture. No new browser.')
