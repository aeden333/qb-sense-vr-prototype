#!/bin/bash
# Makes the whole video again: ambassador-video/cut.mp4. Needs node with Playwright and Chromium, python3 with numpy, scipy and Pillow, and ffmpeg.
set -e
cd "$(dirname "$0")/studio"
[ -d node_modules ] || npm install
PORT=8765 node serve.js & A=$!
PORT=8766 node serve.js & B=$!
trap 'kill $A $B' EXIT
sleep 1
# Real reps of Read & Throw, then the 3D shots (about a second a picture)
for s in 5 11 23; do node game.js g$s $s 14 62 72 110 & P="$P $!"; done; wait $P; P=
node render.js hook:0:48,perk1:0:48,few:0:48,lineup:0:96,back:0:60,sky:0:60 & P="$P $!"
node render.js spot:0:96,helmet:0:72,sky:60:192 & P="$P $!"
node render.js perk2:0:48,take:0:96,full:0:144 & P="$P $!"
wait $P; P=
# The picture inside the Instagram story on the phone
python3 -c "
from PIL import Image
b=Image.open('../frames/take/b0080.jpg').convert('RGBA');b.alpha_composite(Image.open('../frames/take/f0080.webp').convert('RGBA'))
b.convert('RGB').resize((720,1280)).save('../frames/story.jpg',quality=92)"
for r in "0 276" "276 552" "552 828" "828 1104"; do node compose.js $r & P="$P $!"; done; wait $P
python3 sound.py ../sound.wav
bash mux.sh medium
