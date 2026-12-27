#!/usr/bin/env python3
"""The door to our own voice service (deployment/voice-clone, Qwen3-TTS) on this server.

The model takes three gigabytes, so its container sleeps: a line wakes it, and ten minutes without lines put it to
sleep again. The passport process stands in front (src/voice/voice.ts): it reads the sample from the person's own
passport and asks for the consent; here nobody is known by name and no sample is kept. One JSON line in, one out:

    {"text": "...", "lang": "ru", "ref": "<base64 of the sample>"} -> {"ok": true, "wav": "<base64>", "seconds": 7.4}
    {"do": "film", "video": "<id>", "out": "<id>", "lines": ["..."], "segments": [5.6], "ends": [1.5], "lang", "ref"} -> {"ok": true, "seconds": 41.2}

The film of the second is read from the shelf of files and its new copy is left there as in/voice-<out> (film.py).
"""
import base64
import hashlib
import json
import os
import re
import shutil
import socketserver
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.request

import film

SOCKET = os.environ.get("VOICE_SOCKET", "/run/t27-crew/voice.sock")
HOME = os.environ.get("VOICE_HOME", "/opt/t27-voice")
SHELF = os.environ.get("FILES_HOME", "/var/lib/t27-files")
BASE = os.environ.get("VOICE_BASE", "http://127.0.0.1:8098")
NAME, GROUP = "t27-voice", 65534
WAKE_S, SPEAK_S, IDLE_S, SAMPLE_S, TEXT_MAX = 240, 900, 600, 12, 600
KEY = open(f"{HOME}/key", encoding="ascii").read().strip()
turn = threading.Lock()
last = [0.0]


def up():
    try:
        with urllib.request.urlopen(f"{BASE}/health", timeout=3) as r:
            return json.loads(r.read())["ok"] is True
    except (OSError, ValueError, KeyError):
        return False


def wake():
    if up():
        return True
    subprocess.run(["docker", "start", NAME], capture_output=True, timeout=60, check=False)
    end = time.time() + WAKE_S
    while time.time() < end:
        if up():
            return True
        time.sleep(2)
    return False


def sleeper():
    while True:
        time.sleep(60)
        if last[0] and time.time() - last[0] > IDLE_S and turn.acquire(blocking=False):
            try:
                subprocess.run(["docker", "stop", "-t", "5", NAME], capture_output=True, timeout=60, check=False)
                last[0] = 0.0
            finally:
                turn.release()


def sample(raw):
    """Twelve seconds of clean speech and the words in them: the model clones best when it knows the words."""
    with tempfile.TemporaryDirectory() as d:
        open(f"{d}/in", "wb").write(raw)
        cut = ["ffmpeg", "-y", "-loglevel", "error", "-i", f"{d}/in", "-af", "silenceremove=start_periods=1:start_threshold=-40dB", "-t", str(SAMPLE_S), "-ac", "1", "-ar", "24000", f"{d}/ref.wav"]
        subprocess.run(cut, check=True, timeout=60)
        wav = open(f"{d}/ref.wav", "rb").read()
        # Only the words are remembered, under the digest of the sound they belong to, for root alone.
        at = f"{HOME}/words/{hashlib.sha256(wav).hexdigest()}"
        if not os.path.exists(at):
            subprocess.run(["whisper", f"{d}/ref.wav", "--model", "small", "--fp16", "False", "--output_format", "txt", "--output_dir", d], check=True, timeout=600, capture_output=True)
            open(at, "w", encoding="utf-8").write(open(f"{d}/ref.txt", encoding="utf-8").read().replace("\n", " ").strip())
        return wav, open(at, encoding="utf-8").read()


def say(text, lang, wav, words):
    """One line in the voice of the sample, as the bytes of a wav file."""
    last[0] = time.time()
    body = json.dumps({"input": text, "lang": lang, "ref_b64": base64.b64encode(wav).decode(), **({"ref_text": words} if words else {})}).encode()
    ask = urllib.request.Request(f"{BASE}/speak", body, {"Content-Type": "application/json", "Authorization": f"Bearer {KEY}"})
    with urllib.request.urlopen(ask, timeout=SPEAK_S) as r:
        said = r.read(60_000_000)
        print(json.dumps({"said": r.headers.get("X-Seconds"), "took": r.headers.get("X-Took"), "mode": r.headers.get("X-Clone-Mode")}), flush=True)
        return said


def one(q, lang, wav, words):
    said = say(str(q["text"]).strip()[:TEXT_MAX], lang, wav, words)
    return {"ok": True, "wav": base64.b64encode(said).decode()}


def whole(q, lang, wav, words):
    video, out = str(q["video"]), str(q["out"])
    lines, segments = [str(x).strip()[:TEXT_MAX] for x in q["lines"]][:14], [float(x) for x in q["segments"]]
    ends = [float(x) for x in q.get("ends") or []] or None  # an older passport service does not send them
    if ends and len(ends) != len(segments):
        return {"ok": False, "error": "bad request"}
    if not all(re.fullmatch(r"[a-f0-9]{24}", x) for x in (video, out)) or len(lines) != len(segments) or not any(lines):
        return {"ok": False, "error": "bad request"}
    with tempfile.TemporaryDirectory() as d:
        voices = []
        for i, text in enumerate(lines):
            voices.append(f"{d}/{i}.wav" if text else None)
            if text:
                open(voices[-1], "wb").write(say(text, lang, wav, words))
        # The model rests while the film is laid: both together do not fit into the memory.
        subprocess.run(["docker", "stop", "-t", "5", NAME], capture_output=True, timeout=60, check=False)
        total = film.lay(f"{SHELF}/{video[:2]}/{video}", voices, segments, f"{d}/film.mp4", ends)
        at = f"{SHELF}/in/voice-{out}"
        shutil.copyfile(f"{d}/film.mp4", at)
        os.chown(at, GROUP, GROUP)
        os.chmod(at, 0o600)
        return {"ok": True, "seconds": round(total, 1)}


def speak(q):
    work = whole if q.get("do") == "film" else one
    if not q.get("ref") or (work is one and not str(q.get("text", "")).strip()):
        return {"ok": False, "error": "text and ref"}
    if not turn.acquire(timeout=1):
        return {"ok": False, "error": "busy"}
    try:
        last[0] = time.time()
        wav, words = sample(base64.b64decode(q["ref"]))
        if not wake():
            return {"ok": False, "error": "the voice did not wake"}
        return work(q, str(q.get("lang") or "ru")[:3], wav, words)
    except urllib.error.HTTPError as e:
        return {"ok": False, "error": f"voice {e.code}"}
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as e:
        return {"ok": False, "error": type(e).__name__}
    finally:
        last[0] = time.time()
        turn.release()


class Door(socketserver.StreamRequestHandler):
    def handle(self):
        try:
            out = speak(json.loads(self.rfile.readline(30_000_000)))
        except (ValueError, AttributeError):
            out = {"ok": False, "error": "bad request"}
        if not out["ok"]:
            print(json.dumps(out), flush=True)
        try:
            self.wfile.write(json.dumps(out).encode() + b"\n")
        except OSError:
            pass


class Server(socketserver.ThreadingUnixStreamServer):
    daemon_threads = True


if __name__ == "__main__":
    os.makedirs(f"{HOME}/words", mode=0o700, exist_ok=True)
    if os.path.exists(SOCKET):
        os.unlink(SOCKET)
    with Server(SOCKET, Door) as s:
        os.chown(SOCKET, 0, GROUP)
        os.chmod(SOCKET, 0o660)
        threading.Thread(target=sleeper, daemon=True).start()
        s.serve_forever()
