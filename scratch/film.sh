set -e
node render.mjs
ffmpeg -y -loglevel error -i comparison.mp4 -vf 'fps=2,scale=360:-2,tile=5x6' -frames:v 1 sheet.jpg
ffmpeg -y -loglevel error -i comparison.mp4 -vf 'setpts=4*PTS' -threads 2 -crf 18 -pix_fmt yuv420p comparison-slow.mp4
