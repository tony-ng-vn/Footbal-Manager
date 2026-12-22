import re,subprocess
rows=subprocess.check_output(['/bin/ps','-axo','pid=,args='],text=True).splitlines()
found=[]
for row in rows:
    if re.search(r'^(?:\s*\d+\s+)(?:/Applications/Google Chrome.app/Contents/MacOS/Google Chrome(?:\s|$)|(?:/\S*/)?(?:ffmpeg|node)\s)',row):
        if '--headless' in row or 'h264_videotoolbox' in row or re.search('/(?:skinned|duel|watch)/(?:capture|smoke).mjs',row):
            found.append(row.split()[0])
        if 'Google Chrome.app/Contents/MacOS/Google Chrome' in row:
            print('Chrome main process',row.split()[0],'headless','--headless' in row)
print('Capture processes',found)
if found: raise SystemExit('Prior capture is running')
