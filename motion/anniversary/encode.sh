#!/usr/bin/env bash
# Run from the directory containing sculpture.py, once all cyclical frames exist.
set -eu
cd "$(dirname "$0")"
OUT=../../public/festa-60th/media
test -f tmp/frames/f0192.png
ff_bin=ffmpeg
probe_bin=ffprobe
if [ -n "${FF_DIR:-}" ]; then
  export DYLD_LIBRARY_PATH="$FF_DIR"
  ff_bin="$FF_DIR/ffmpeg"
  probe_bin="$FF_DIR/ffprobe"
fi
"$ff_bin" -hide_banner -loglevel error -y -framerate 24 -start_number 1 -i 'tmp/frames/f%04d.png' -frames:v 192 -an -vf 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p' -c:v libx264 -preset slow -crf "${CRF:-22}" -g 48 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "$OUT/sixty-sculpture.mp4"
"$probe_bin" -v error -show_entries stream=codec_name,nb_frames,duration,width,height -of compact "$OUT/sixty-sculpture.mp4"
cwebp -quiet -q 92 tmp/frames/f0001.png -o "$OUT/sixty-sculpture.webp"
