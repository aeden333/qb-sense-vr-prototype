#!/bin/bash
# finished pictures + soundtrack -> the video, ready for Instagram
cd "$(dirname "$0")/.."
SOUND=sound.wav; [ -f sound-voice.wav ] && SOUND=sound-voice.wav   # with the narrator, if he is there
ffmpeg -v error -y -framerate 30 -i frames/out/o%04d.jpg -i $SOUND -af "volume=${2:-0.8}dB,aresample=192000,alimiter=limit=0.72:attack=3:release=60:level=disabled,aresample=48000" -c:v libx264 -preset ${1:-medium} -crf 20 -maxrate 9M -bufsize 14M -profile:v high -pix_fmt yuv420p -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 320k -aac_tns 0 -movflags +faststart -shortest cut.mp4
ls -la cut.mp4; ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,duration,nb_frames -of csv cut.mp4
