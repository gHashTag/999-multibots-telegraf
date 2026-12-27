#!/bin/bash
# Our own voice service on this server: builds the image once, makes a sleeping container and its door.
# Undo: systemctl disable --now t27-voice; docker rm -f t27-voice; docker rmi t27-voice:local
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; V=/opt/t27-voice
stop() { echo "NOT DONE: $*"; exit 1; }
free=$(df --output=avail -BG / | tail -1 | tr -dc 0-9)
if ! docker image inspect t27-voice:local >/dev/null 2>&1; then
  [ "$free" -ge 14 ] || stop "only ${free}G of free room, the image needs about 6 and the database its own"
  mkdir -p "$V/src" && install -m 644 "$HERE/voice-clone/server.py" "$HERE/voice-clone/Dockerfile" "$V/src/" || stop "files"
  echo "building, free ${free}G"
  nice -n 15 docker build -q --build-arg VOICE_CLONE_MODEL=0.6B -t t27-voice:local "$V/src" > "$V/build.log" 2>&1 || { tail -15 "$V/build.log"; stop "the image did not build"; }
fi
[ -s "$V/key" ] || { umask 077; head -c 32 /dev/urandom | base64 | tr -dc A-Za-z0-9 > "$V/key"; umask 022; }
chmod 600 "$V/key"; install -m 644 "$HERE/voice-gate.py" "$HERE/film.py" "$V/" || stop "the gate"
umask 077; printf 'VOICE_CLONE_KEY=%s\n' "$(cat "$V/key")" > "$V/env"; umask 022
docker rm -f t27-voice >/dev/null 2>&1
docker create --name t27-voice --memory 5000m --memory-swap 8000m --cpus 3 --pids-limit 256 --cap-drop ALL --security-opt no-new-privileges \
  --env-file "$V/env" -e VOICE_CLONE_MODEL=0.6B -e VOICE_CLONE_THREADS=3 -e VOICE_CLONE_DTYPE=bfloat16 -e MALLOC_ARENA_MAX=2 -e MALLOC_TRIM_THRESHOLD_=100000 -p 127.0.0.1:8098:8080 t27-voice:local >/dev/null || stop "the container"
command -v whisper >/dev/null || echo "note: no whisper here, the clone will not know the words of the sample"
cat > /etc/systemd/system/t27-voice.service <<UNIT
[Unit]
Description=The door to our own voice service (a unix socket for the passport's container)
After=docker.service t27-crew.service
# The socket lives in the folder of the crew, which is made anew at its every start.
PartOf=t27-crew.service

[Service]
ExecStart=/usr/bin/python3 $V/voice-gate.py
Restart=always
RestartSec=10
Environment=PATH=/usr/local/bin:/usr/bin:/bin:/root/.local/bin

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload; systemctl enable -q t27-voice; systemctl restart t27-voice; sleep 2
systemctl is-active -q t27-voice || { journalctl -u t27-voice -n 15 --no-pager -o cat; stop "the door"; }
df -h / | tail -1
echo "VOICE READY"
