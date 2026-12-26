#!/usr/bin/env python3
"""The door to Hermes and DSH, the two agents that live on this server.

It listens on a unix socket that only root and the group of the passport's container can open: no port, no key.
The passport process stands in front and lets admins through (src/crew/routes.ts); here a line becomes one run of
the agent's own command, without a shell, and its answer comes back. DSH thinks with the ladder of this server
(127.0.0.1:3131), Hermes with the model of its own profile. One request and one answer, as JSON lines:

    {"do": "status"}                                 -> {"ok": true, "crew": {"hermes": {"awake": true}, ...}}
    {"do": "ask", "agent": "hermes", "text": "..."}  -> {"ok": true, "text": "..."}
    {"do": "ask", ..., "wait": 900, "run": "id"}     a step of a run (GODMODE): more time, and it can be stopped
    {"do": "stop", "agent": "hermes", "run": "id"}   ends the program of that run and no other
    {"do": "think", "text": "...", "model": "auto"}  -> a model of the ladder, through the agent gate beside
"""
import json
import os
import re
import signal
import socketserver
import subprocess
import sys
import threading
import time
import urllib.request

SOCKET = os.environ.get("CREW_SOCKET", "/run/t27-crew/crew.sock")
HOME = os.environ.get("CREW_HOME", "/root/t27-crew")
LADDER = "http://127.0.0.1:3131/v1"
MODEL = "glm-5.3-flash"
THINK = os.environ.get("CREW_THINK", "http://127.0.0.1:8093/think")
TEXT_MAX, WAIT_S, WAIT_MAX, THINK_S, AGAIN_S = 48000, 170, 900, 130, 600
GROUP = 65534  # the user of the passport's container

DSH_PATCH = f"""- id: llm-pi-ai
  name: "@deepseek-ai/dsh-llm-pi-ai"
  config:
    providers:
      t27-ladder:
        displayName: T27 ladder
        api: openai-completions
        baseURL: {LADDER}
        apiKeyEnv: T27_LOCAL_KEY
        models:
          - id: {MODEL}
            name: {MODEL}
            contextWindow: 131072
            maxTokens: 8192
- id: agent-default-model
  config:
    provider: t27-ladder
    model: {MODEL}
"""
RUN = {
    # "-z" is its one-shot door; "chat --query-file" answered invalid_params with the same profile.
    "hermes": ["hermes", "-p", "t27coder", "-z", "{text}"],
    "dsh": ["dsh", "headless", "--patch", f"{HOME}/dsh.yml", "-"],
}
ENV = {**os.environ, "HOME": "/root", "PATH": "/root/.local/bin:/usr/local/bin:/usr/bin:/bin", "T27_LOCAL_KEY": "local", "NO_COLOR": "1"}
state = {name: {"awake": False, "at": 0.0, "why": "not asked yet"} for name in RUN}
turn = {name: threading.Lock() for name in RUN}
running = {}  # agent -> (run, program)


def clean(text):
    text = re.sub(r"\x1b\[[0-9;?]*[A-Za-z]", "", text)
    keep = [x for x in text.splitlines() if not re.match(r"^\s*(session_id:|session:|resume this session|\[trinity-ui-kit\]|dsh: skipping)", x, re.I)]
    return "\n".join(keep).strip()


def end(program):
    try:
        os.killpg(program.pid, signal.SIGTERM)
    except OSError:
        pass


def stop(name, run):
    mine, program = running.get(name, ("", None))
    if program and run and mine == run:
        end(program)
        return {"ok": True}
    return {"ok": False, "error": "not running"}


def think(text, model):
    body = json.dumps({"prompt": text[:TEXT_MAX], "model": model}).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(THINK, body, {"Content-Type": "application/json"}), timeout=THINK_S) as r:
            said = json.loads(r.read(400000))
        return {"ok": True, "text": said["text"], "model": said.get("model", "")}
    except Exception as e:  # no rung answered, or the gate is down
        return {"ok": False, "error": type(e).__name__}


def ask(name, text, wait=WAIT_S, run=""):
    if not turn[name].acquire(timeout=5):
        return {"ok": False, "error": "busy"}
    try:
        text = text[:TEXT_MAX].replace("\0", "")
        line = [text if x == "{text}" else x for x in RUN[name]]
        r = subprocess.Popen(line, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, cwd=HOME, env=ENV, start_new_session=True)
        running[name] = (run, r)
        out, err = r.communicate("" if text in line else text, timeout=max(1, min(WAIT_MAX, wait)))
        said = clean(out)
        good = r.returncode == 0 and bool(said)
        why = "" if good else (clean(err) or said or f"exit {r.returncode}")[-300:]
    except subprocess.TimeoutExpired:
        end(r)
        try:
            r.communicate(timeout=10)
        except subprocess.TimeoutExpired:
            os.killpg(r.pid, signal.SIGKILL)
        good, said, why = False, "", "too slow"
    except OSError as e:
        good, said, why = False, "", type(e).__name__
    finally:
        running.pop(name, None)
        turn[name].release()
    state[name] = {"awake": good or why == "too slow", "at": time.time(), "why": why}
    print(json.dumps({"agent": name, "ok": good, "why": why[:160]}), flush=True)
    return {"ok": True, "text": said} if good else {"ok": False, "error": why}


def wake(name):
    threading.Thread(target=ask, args=(name, "Answer with one word: pong"), daemon=True).start()


class Door(socketserver.StreamRequestHandler):
    def handle(self):
        try:
            q = json.loads(self.rfile.readline(200000))
            name = q.get("agent")
            if q.get("do") == "status":
                for n, s in state.items():
                    if not s["awake"] and time.time() - s["at"] > AGAIN_S and not turn[n].locked():
                        wake(n)
                out = {"ok": True, "crew": {n: {"awake": s["awake"]} for n, s in state.items()}}
            elif q.get("do") == "ask" and name in RUN and str(q.get("text", "")).strip():
                out = ask(name, str(q["text"]), int(q.get("wait") or WAIT_S), str(q.get("run") or ""))
            elif q.get("do") == "stop" and name in RUN:
                out = stop(name, str(q.get("run") or ""))
            elif q.get("do") == "think" and str(q.get("text", "")).strip():
                out = think(str(q["text"]), str(q.get("model") or "auto"))
            else:
                out = {"ok": False, "error": "bad request"}
        except (ValueError, AttributeError):
            out = {"ok": False, "error": "bad request"}
        try:
            self.wfile.write(json.dumps(out).encode() + b"\n")
        except OSError:
            pass


class Server(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    daemon_threads = True


if __name__ == "__main__":
    if sys.argv[1:] == ["--ask"]:  # by hand: crew-gate.py --ask < line.json
        print(json.dumps(ask(**json.load(sys.stdin)), ensure_ascii=False))
        sys.exit()
    os.makedirs(HOME, exist_ok=True)
    with open(f"{HOME}/dsh.yml", "w", encoding="utf-8") as f:
        f.write(DSH_PATCH)
    folder = os.path.dirname(SOCKET)
    os.makedirs(folder, exist_ok=True)
    if os.path.exists(SOCKET):
        os.unlink(SOCKET)
    with Server(SOCKET, Door) as s:
        if os.geteuid() == 0:
            os.chown(folder, 0, GROUP)
            os.chown(SOCKET, 0, GROUP)
        os.chmod(folder, 0o750)
        os.chmod(SOCKET, 0o660)
        for one in RUN:
            wake(one)
        s.serve_forever()
