#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
# Incoming and outgoing cuts in the same 24 fps Resolve master, never on top of a dance.
media=../../public/festa-60th/media
master=${1:-$media/festa60-reflected-light-20261212.mp4}
ffmpeg -nostdin -loglevel error -y -i "$master" -i out/history.mp4 -i out/quickstep.mp4 -filter_complex '
[0:v]split=4[a][b][c][d]; [1:v]split=3[x][y][z];
[a]trim=end_frame=178,setpts=PTS-STARTPTS[a0];
[x]trim=end_frame=72,setpts=PTS-STARTPTS[x0];
[b]trim=start_frame=178:end_frame=433,setpts=PTS-STARTPTS[b0];
[y]trim=start_frame=72:end_frame=144,setpts=PTS-STARTPTS[y0];
[c]trim=start_frame=433:end_frame=573,setpts=PTS-STARTPTS[c0];
[z]trim=start_frame=144:end_frame=216,setpts=PTS-STARTPTS[z0];
[d]trim=start_frame=573,setpts=PTS-STARTPTS[d0];
[a0][x0][b0][y0][2:v][c0][z0][d0]concat=n=8:v=1:a=0,setsar=1[v]' \
-map '[v]' -map_metadata -1 -an -r 24 -preset medium -crf 21 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -movflags +faststart "$media/anniversary-memories.mp4"
