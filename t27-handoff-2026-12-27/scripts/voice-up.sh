#!/bin/bash
# The owner's order, 2026-12-27 09:53: his own voice over reels and posts. Puts our own voice service on the VPS.
HERE="$(cd "$(dirname "$0")" && pwd)"
exec > >(tee "$HERE/look.log") 2>&1
for d in givel-vps vps-fornex; do ssh -o BatchMode=yes -o ConnectTimeout=15 "$d" true 2>/dev/null && { D="$d"; break; }; done
[ -n "${D:-}" ] || { echo "NOT DONE: no way to the server"; echo "LOOK DONE"; exit 1; }
tar czf - -C "$HERE/voice" . | ssh "$D" 'rm -rf /root/t27-voice-in && mkdir -p /root/t27-voice-in && tar xzf - -C /root/t27-voice-in && { nohup bash /root/t27-voice-in/voice-install.sh > /root/t27-voice-in/log 2>&1 < /dev/null & } ; sleep 1; ls /root/t27-voice-in'
for i in $(seq 1 240); do sleep 10; L=$(ssh "$D" 'tail -20 /root/t27-voice-in/log'); case "$L" in *"VOICE READY"*|*"NOT DONE"*) break;; esac; [ $((i % 6)) = 0 ] && echo "$((i / 6)) min"; done
echo "$L"; echo "LOOK DONE"
# A trial with a voice of macOS, not with anybody's own: the whole way from words to a film.
if [[ "$L" == *"VOICE READY"* ]]; then
  T="$(mktemp -d)"; (say -v Milena -o "$T/s.aiff" "Привет. Это проверка озвучки. Одна спецификация даёт код для программы и для микросхемы, и проверки лежат в том же файле." || say -o "$T/s.aiff" "Hello. This is a trial of the voice service. One specification gives the code for a program and for a chip.") 2>&1
  afconvert -f WAVE -d LEI16@24000 "$T/s.aiff" "$T/s.wav"
  cat > "$T/try.py" <<'P'
import base64, json, os, socket, subprocess, time
i, o = "f" * 24, "e" * 24
S = "/var/lib/t27-files"
os.makedirs(f"{S}/ff", exist_ok=True)
os.makedirs(f"{S}/in", exist_ok=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=s=1080x1920:r=30:d=12", "-pix_fmt", "yuv420p", "-f", "mp4", f"{S}/ff/{i}"], check=True)
s = socket.socket(socket.AF_UNIX); s.settimeout(1700); s.connect("/run/t27-crew/voice.sock")
t = time.time()
q = {"do": "film", "video": i, "out": o, "lang": "ru", "ref": base64.b64encode(open("/tmp/t27-try.wav", "rb").read()).decode(), "segments": [6.0, 6.0], "lines": ["Язык T27.", "Одна спека. Из неё выходит код для программ и чипов."]}
s.sendall(json.dumps(q).encode() + b"\n"); b = b""
while (p := s.recv(65536)): b += p
print("TRIAL", b.decode()[:300], "took", round(time.time() - t), "s")
os.remove(f"{S}/ff/{i}")
if os.path.exists(f"{S}/in/voice-{o}"): os.replace(f"{S}/in/voice-{o}", "/tmp/t27-try.mp4")
P
  scp -q "$T/s.wav" "$D:/tmp/t27-try.wav"; scp -q "$T/try.py" "$D:/root/t27-voice-in/try.py"
  ssh "$D" 'swapon --show; (while sleep 5; do docker stats --no-stream --format "{{.MemUsage}} {{.CPUPerc}}" t27-voice; done > /tmp/t27-mem 2>/dev/null & echo $! > /tmp/t27-mem.pid); python3 /root/t27-voice-in/try.py; kill $(cat /tmp/t27-mem.pid); sort -k1 -h /tmp/t27-mem | tail -2; docker inspect -f "oom={{.State.OOMKilled}}" t27-voice; journalctl -u t27-voice -n 8 --no-pager -o cat; free -m | sed -n 2p; df -h / | tail -1'
  scp -q "$D:/tmp/t27-try.mp4" "$HERE/voice-try.mp4" && ssh "$D" 'rm -f /tmp/t27-try.mp4 /tmp/t27-try.wav'
  ls -la "$HERE/voice-try.mp4"; echo "TRIAL DONE"
fi
