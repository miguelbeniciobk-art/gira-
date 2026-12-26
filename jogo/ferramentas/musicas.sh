#!/bin/bash
# musicas.sh pasta : cada <classe>.wav|mp3 da pasta vira jogo/musicas/<classe>.mp3, sem silêncio nas pontas, no mesmo volume e leve
D="$(cd "$(dirname "$0")/.." && pwd)/musicas"; mkdir -p "$D"
for f in "$1"/*.mp3 "$1"/*.wav; do [ -f "$f" ] || continue; n=$(basename "${f%.*}"); [[ $n =~ ^[a-z-]+$ ]] || continue; n=${n//-/}
ffmpeg -v error -y -i "$f" -map_metadata -1 -vn -af "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5" -ar 44100 -c:a libmp3lame -b:a 80k "$D/$n.mp3" && echo "$n $(stat -c %s "$D/$n.mp3")"; done
